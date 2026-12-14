import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import TelaSegura from '../../components/TelaSegura';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { alunoService } from '../../services';
import { borderRadius, colors, shadows, spacing, textStyles } from '../../theme';
import Icon, { IconNames } from '../../components/Icon';
import { useToast } from '../../components/Toast';
import type { MeuPonto, ViagemAgendaUI } from '../../services/alunoService';
import { usePresencaViagem } from '../../hooks/usePresencaViagem';
import EscolhaPontoSheet, { LinhaDosPontos } from '../../components/EscolhaPontoSheet';
import { withFabSpace } from '../../config/feedback';
import SubHeader from '../../components/SubHeader';
import Tappable from '../../components/Tappable';
import AvisoViagemCancelada from '../../components/AvisoViagemCancelada';
import DialogoConfirmacao from '../../components/DialogoConfirmacao';
import { formatarSentido } from '../../utils/formatarSentido';
import { formatarHora } from '../../utils/formatarHora';
import { formatarData } from '../../utils/dataLocal';
import { presencaTravada } from '../../utils/aBordo';
import { CACHE_VIAGENS_ALUNO, chaveDoCache, guardarCache, lerCache } from '../../utils/cacheTela';
import { useAuth } from '../../contexts/AuthContext';

type RootParamList = Record<string, object | undefined>;
type Props = {
  navigation: NativeStackNavigationProp<RootParamList>;
  route: RouteProp<{ RotaAluno: { rota?: Record<string, unknown> } }, 'RotaAluno'>;
};

const CAPACITY_WARN = 0.85;

const CapacityPill: React.FC<{ confirmed: number; total: number }> = ({
  confirmed,
  total,
}) => {
  if (total === 0) return null;
  const pct = Math.min(1, confirmed / total);
  const quaseLotado = pct >= CAPACITY_WARN;
  return (
    <View
      style={styles.capacityWrap}
      accessible
      accessibilityLabel={`${confirmed} de ${total} vagas confirmadas`}>
      <View style={styles.barTrack}>
        <View
          style={[
            styles.barFill,
            {
              width: `${pct * 100}%` as `${number}%`,
              backgroundColor: quaseLotado ? colors.warning.main : colors.success.main,
            },
          ]}
        />
      </View>
      <View style={styles.capacityRow}>
        <Text style={styles.capacityText}>{confirmed}/{total} vagas</Text>
        {quaseLotado && (
          <View style={styles.quaseLotadoBadge}>
            <Text style={styles.quaseLotadoText}>Quase lotado</Text>
          </View>
        )}
      </View>
    </View>
  );
};

// Botão de presença de um card de viagem, com a folha de escolha de ponto e o diálogo de cancelar.
const PresencaDaViagem: React.FC<{ viagem: ViagemAgendaUI; onMudou: (confirmada: boolean) => void }> = ({
  viagem,
  onMudou,
}) => {
  const { confirmada, salvando, confirmar, cancelar, alterar, nomesPontos, folhaProps } = usePresencaViagem(
    viagem,
    !!viagem.status_confirmacao,
    onMudou,
  );
  const [cancelando, setCancelando] = useState(false);
  const travada = presencaTravada(confirmada, viagem.status_viagem);

  return (
    <>
      {confirmada ? <LinhaDosPontos {...nomesPontos} onAlterar={alterar} /> : null}
      {travada ? (
        <Text style={styles.presencaTravada}>Presença confirmada</Text>
      ) : (
        <Tappable
          style={[
            styles.confirmarButton,
            confirmada && styles.confirmarButtonActive,
            salvando && styles.confirmarButtonDisabled,
          ]}
          onPress={confirmada ? () => setCancelando(true) : confirmar}
          disabled={salvando}
          accessibilityRole="button"
          accessibilityLabel={confirmada ? 'Cancelar presença' : 'Confirmar presença'}
          accessibilityState={{ disabled: salvando }}
          hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}>
          {salvando ? (
            <ActivityIndicator color={colors.primary.contrast} />
          ) : (
            <>
              <Icon
                name={confirmada ? IconNames.close : IconNames.checkCircle}
                size="md"
                color={colors.primary.contrast}
              />
              <Text style={styles.confirmarButtonText}>
                {confirmada ? 'Cancelar Presença' : 'Confirmar Presença'}
              </Text>
            </>
          )}
        </Tappable>
      )}
      <EscolhaPontoSheet {...folhaProps} />
      <DialogoConfirmacao
        visible={cancelando}
        titulo="Cancelar presença?"
        resumo="O motorista deixa de contar com você nesta viagem."
        onCancelar={() => setCancelando(false)}
        principal={{ texto: 'Manter presença', cor: colors.success.main, onPress: () => setCancelando(false) }}
        secundario={{
          texto: 'Sim, cancelar',
          cor: colors.error.main,
          carregando: salvando,
          onPress: async () => {
            await cancelar();
            setCancelando(false);
          },
        }}
      />
    </>
  );
};

const VIAGENS_POR_PAGINA = 10;

const RotaAluno: React.FC<Props> = ({ navigation, route }) => {
  const rota = route?.params?.rota;
  const toast = useToast();

  const { user } = useAuth();
  const chaveViagens = chaveDoCache((user as { id?: string } | null)?.id, CACHE_VIAGENS_ALUNO);
  // Última lista vista: aparece na hora e a nova substitui por trás, sem spinner.
  const emCache = lerCache(chaveViagens) as ViagemAgendaUI[] | undefined;

  const isAllTrips = !rota;
  const filtrarDaRota = (lista: ViagemAgendaUI[]) =>
    isAllTrips ? lista : lista.filter((v) => v.rota_id === (rota.id as string));
  const statusDePresenca = (lista: ViagemAgendaUI[]) => {
    const mapa: Record<string, boolean> = {};
    for (const viagem of lista) {
      mapa[viagem.id ?? ''] = viagem.status_confirmacao ?? false;
    }
    return mapa;
  };

  const [viagens, setViagens] = useState<ViagemAgendaUI[]>(emCache ? filtrarDaRota(emCache) : []);
  const [presencasStatus, setPresencasStatus] = useState<Record<string, boolean>>(
    emCache ? statusDePresenca(filtrarDaRota(emCache)) : {},
  );
  const [loading, setLoading] = useState(!emCache);
  // Há mais viagens além das já mostradas: o servidor devolveu uma página cheia.
  const [temMais, setTemMais] = useState(false);
  const [carregandoMais, setCarregandoMais] = useState(false);
  const quantidadeRef = useRef(0);
  const [refreshing, setRefreshing] = useState(false);
  const [meuPonto, setMeuPonto] = useState<MeuPonto | null>(null);
  const [esquecerAberto, setEsquecerAberto] = useState(false);
  const [esquecendo, setEsquecendo] = useState(false);
  const isMountedRef = useRef(true);
  const ultimaCargaRef = useRef(0);

  const screenTitle = isAllTrips ? 'Minhas Viagens' : (rota.nome as string);

  const loadViagens = useCallback(async () => {
    try {
      // Recarregar (depois de confirmar, ao puxar) mantém as páginas que o aluno já abriu.
      const limit = Math.max(VIAGENS_POR_PAGINA, quantidadeRef.current);
      const todasViagens = await alunoService.listarViagens({
        limit,
        rotaId: isAllTrips ? undefined : (rota.id as string),
      });
      // A lista da rota é só um pedaço: o cache compartilhado com a Home guarda a lista inteira.
      if (isAllTrips) guardarCache(chaveViagens, todasViagens);
      const viagensFiltradas = filtrarDaRota(todasViagens);

      quantidadeRef.current = viagensFiltradas.length;
      setTemMais(todasViagens.length >= limit);
      setViagens(viagensFiltradas);
      setPresencasStatus(statusDePresenca(viagensFiltradas));

      if (!isAllTrips) {
        try {
          setMeuPonto(await alunoService.obterMeuPonto(rota.id as string));
        } catch {
          setMeuPonto(null);
        }
      }
    } catch {
      toast.error('Não foi possível carregar as viagens.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isAllTrips, rota?.id, toast, chaveViagens]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    ultimaCargaRef.current = Date.now();
    loadViagens();
    return () => {
      isMountedRef.current = false;
    };
  }, [loadViagens]);

  // Ao abrir a tela o foco dispara junto com a carga do mount: a segunda busca seria repetida.
  useEffect(() => {
    const unsubscribe = navigation?.addListener?.('focus', () => {
      if (!isMountedRef.current) return;
      if (Date.now() - ultimaCargaRef.current < 2000) return;
      ultimaCargaRef.current = Date.now();
      loadViagens();
    });
    return unsubscribe as (() => void) | undefined;
  }, [navigation, loadViagens]);

  const carregarMais = async () => {
    if (carregandoMais) return;
    setCarregandoMais(true);
    try {
      const proxima = await alunoService.listarViagens({
        limit: VIAGENS_POR_PAGINA,
        offset: viagens.length,
        rotaId: isAllTrips ? undefined : (rota.id as string),
      });
      const vistas = new Set(viagens.map((v) => v.id));
      const novas = proxima.filter((v) => !vistas.has(v.id));
      const todas = [...viagens, ...novas];
      quantidadeRef.current = todas.length;
      setViagens(todas);
      setPresencasStatus((atual) => ({ ...atual, ...statusDePresenca(novas) }));
      setTemMais(proxima.length >= VIAGENS_POR_PAGINA);
    } catch {
      toast.error('Não foi possível carregar mais viagens.');
    } finally {
      setCarregandoMais(false);
    }
  };

  const getStatusConfig = (status: string) => {
    switch (status) {
      case 'Confirmado':
        return { color: colors.success.main, bg: colors.success.light, icon: IconNames.checkCircle };
      case 'Não confirmado':
        return { color: colors.warning.main, bg: colors.warning.light, icon: IconNames.warning };
      case 'Encerrada':
        return { color: colors.text.secondary, bg: colors.neutral[100], icon: IconNames.checkCircle };
      case 'Cancelada':
        return { color: colors.error.main, bg: colors.error.light, icon: IconNames.error };
      default:
        return { color: colors.text.hint, bg: colors.neutral[100], icon: IconNames.info };
    }
  };

  const esquecerMeuPonto = async () => {
    if (!rota?.id) return;
    setEsquecendo(true);
    try {
      setMeuPonto(await alunoService.esquecerMeuPonto(rota.id as string));
      toast.success('Escolha esquecida.');
      loadViagens();
    } catch {
      toast.error('Não foi possível esquecer a escolha.');
    } finally {
      setEsquecendo(false);
      setEsquecerAberto(false);
    }
  };

  const podeConfirmar = (viagem: ViagemAgendaUI): boolean => {
    if (!viagem.data) return true;
    const [year, month, day] = viagem.data.split('-').map(Number);
    const tripDate = new Date(year, month - 1, day);
    if (isNaN(tripDate.getTime())) return true;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return tripDate >= today;
  };

  const abrirDetalhe = (viagem: ViagemAgendaUI) => {
    navigation.navigate('DetalheViagem', {
      rota: rota || { id: viagem.rota_id, nome: viagem.rota_nome },
      viagem,
    });
  };

  const getStatusFromViagem = (viagem: ViagemAgendaUI): string => {
    if (viagem.status_viagem === 'CANCELADA') return 'Cancelada';
    const isConfirmed = presencasStatus[viagem.id ?? ''] ?? viagem.status_confirmacao;
    return isConfirmed ? 'Confirmado' : 'Não confirmado';
  };

  if (loading) {
    return (
      <TelaSegura style={styles.container}>
        <SubHeader titulo={screenTitle} onBack={() => navigation.goBack()} />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary.main} />
        </View>
      </TelaSegura>
    );
  }

  return (
    <TelaSegura style={styles.container}>
      <SubHeader
        titulo={screenTitle}
        subtitulo={`${viagens.length}${temMais ? '+' : ''} viage${viagens.length !== 1 ? 'ns' : 'm'}`}
        onBack={() => navigation.goBack()}
      />

      <ScrollView
        contentContainerStyle={withFabSpace()}
        style={styles.scrollView}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadViagens();
            }}
            colors={[colors.primary.main]}
            tintColor={colors.primary.main}
          />
        }>
        <View style={styles.content}>
          {meuPonto && (meuPonto.ponto_embarque || meuPonto.ponto_desembarque) ? (
            <View style={styles.meusPontos}>
              <Text style={styles.meusPontosTitulo}>Meus pontos</Text>
              {meuPonto.ponto_embarque ? (
                <Text style={styles.meusPontosLinha}>Embarque: {meuPonto.ponto_embarque.apelido}</Text>
              ) : null}
              {meuPonto.ponto_desembarque ? (
                <Text style={styles.meusPontosLinha}>Desembarque: {meuPonto.ponto_desembarque.apelido}</Text>
              ) : null}
              <Tappable
                onPress={() => setEsquecerAberto(true)}
                sombra={false}
                accessibilityLabel="Esquecer minha escolha">
                <Text style={styles.meusPontosEsquecer}>Esquecer minha escolha</Text>
              </Tappable>
            </View>
          ) : null}
          <Text style={styles.sectionTitle} accessibilityRole="header">
            Viagens
          </Text>

          {viagens.length > 0 ? (
            viagens.map((viagem) => {
              const status = getStatusFromViagem(viagem);
              const statusConfig = getStatusConfig(status);

              return (
                <View
                  key={viagem.id}
                  style={styles.viagemCard}
                  accessible
                  accessibilityLabel={`Viagem ${formatarSentido(viagem.tipo)} às ${formatarHora(viagem.horario_inicio)}, ${formatarData(viagem.data)}, ${status}`}>
                  <Tappable
                    navega
                    onPress={() => abrirDetalhe(viagem)}
                    accessibilityRole="button"
                    accessibilityLabel="Ver detalhes desta viagem"
                    accessibilityHint="Abre a tela de detalhes">
                  <View style={styles.viagemHeader}>
                    <View style={styles.viagemInfo}>
                      <View style={styles.viagemTipoContainer}>
                        <View style={styles.tipoBadge}>
                          <Text style={styles.viagemTipo}>{formatarSentido(viagem.tipo)}</Text>
                        </View>
                        <Text style={styles.viagemHorario}>
                          {formatarHora(viagem.horario_inicio)}
                        </Text>
                      </View>
                      <View style={styles.dateRow}>
                        <Icon name={IconNames.calendarToday} size="sm" color={colors.text.secondary} />
                        <Text style={styles.viagemData}>{formatarData(viagem.data)}</Text>
                      </View>
                      {isAllTrips && viagem.rota_nome && (
                        <View style={styles.dateRow}>
                          <Icon name={IconNames.route} size="sm" color={colors.text.secondary} />
                          <Text style={styles.viagemData}>{viagem.rota_nome}</Text>
                        </View>
                      )}
                    </View>
                    <View style={[styles.statusBadge, { backgroundColor: statusConfig.bg }]}>
                      <Icon name={statusConfig.icon} size="xs" color={statusConfig.color} />
                      <Text style={[styles.statusText, { color: statusConfig.color }]}>
                        {status}
                      </Text>
                    </View>
                  </View>

                  {/* Viagem cancelada mostra o motivo; as outras, as vagas */}
                  {viagem.status_viagem === 'CANCELADA' ? (
                    <AvisoViagemCancelada compacto motivo={viagem.motivo_cancelamento} />
                  ) : (
                    <CapacityPill
                      confirmed={viagem.alunos_confirmados_count}
                      total={viagem.total_alunos}
                    />
                  )}
                  </Tappable>

                  {viagem.status_viagem !== 'CANCELADA' && podeConfirmar(viagem) && (
                    <PresencaDaViagem
                      key={`${viagem.id}-${viagem.precisa_escolher_ponto}-${viagem.status_confirmacao}`}
                      viagem={viagem}
                      onMudou={(confirmada) => {
                        setPresencasStatus((prev) => ({ ...prev, [viagem.id ?? '']: confirmada }));
                        loadViagens();
                      }}
                    />
                  )}

                  <Tappable navega
                    style={styles.detalhesButton}
                    onPress={() => abrirDetalhe(viagem)}
                    accessibilityRole="button"
                    accessibilityLabel="Ver detalhes desta viagem"
                    accessibilityHint="Abre a tela de detalhes">
                    <Text style={styles.detalhesButtonText}>Ver Detalhes</Text>
                    <Icon name={IconNames.chevronRight} size="md" color={colors.primary.main} />
                  </Tappable>
                </View>
              );
            })
          ) : (
            <View style={styles.emptyState} accessible accessibilityLabel="Nenhuma viagem encontrada">
              <Icon name={IconNames.schedule} size="huge" color={colors.neutral[300]} />
              <Text style={styles.emptyStateText}>
                {isAllTrips
                  ? 'Nenhuma viagem agendada nas suas rotas'
                  : 'Nenhuma viagem encontrada para esta rota'}
              </Text>
            </View>
          )}
          {temMais ? (
            <Tappable
              style={styles.verMais}
              onPress={carregarMais}
              disabled={carregandoMais}
              sombra={false}
              accessibilityLabel="Ver mais viagens">
              {carregandoMais ? (
                <ActivityIndicator color={colors.primary.main} />
              ) : (
                <Text style={styles.verMaisTexto}>Ver mais viagens</Text>
              )}
            </Tappable>
          ) : null}
        </View>
      </ScrollView>
      <DialogoConfirmacao
        visible={esquecerAberto}
        titulo="Esquecer minha escolha?"
        resumo="O app volta a perguntar onde você embarca e desce a cada confirmação."
        onCancelar={() => setEsquecerAberto(false)}
        principal={{ texto: 'Manter escolha', cor: colors.success.main, onPress: () => setEsquecerAberto(false) }}
        secundario={{
          texto: 'Sim, esquecer',
          cor: colors.error.main,
          carregando: esquecendo,
          onPress: esquecerMeuPonto,
        }}
      />
    </TelaSegura>
  );
};

const styles = StyleSheet.create({
  verMais: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.md,
    marginTop: spacing.md,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.primary.main,
  },
  verMaisTexto: { ...textStyles.body, color: colors.primary.main, fontWeight: '700' as const },
  meusPontos: {
    backgroundColor: colors.background.paper,
    borderRadius: borderRadius.lg,
    padding: spacing.base,
    marginBottom: spacing.base,
    gap: spacing.xs,
    ...shadows.sm,
  },
  meusPontosTitulo: { ...textStyles.h5, color: colors.text.primary },
  meusPontosLinha: { ...textStyles.body, color: colors.text.secondary },
  meusPontosEsquecer: {
    ...textStyles.caption,
    color: colors.text.secondary,
    fontWeight: '700' as const,
    textDecorationLine: 'underline',
    marginTop: spacing.xs,
  },
  container: { flex: 1, backgroundColor: colors.background.default },
  header: {
    backgroundColor: colors.primary.dark,
    paddingHorizontal: spacing.base,
    paddingTop: spacing.base,
    paddingBottom: spacing.xl,
    borderBottomLeftRadius: borderRadius.xxl,
    borderBottomRightRadius: borderRadius.xxl,
  },
  headerTop: { flexDirection: 'row', alignItems: 'center' },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: borderRadius.full,
    backgroundColor: colors.primary.main,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitleContainer: { flex: 1, marginLeft: spacing.md },
  title: { ...textStyles.h3, color: colors.primary.contrast },
  headerSubtitle: {
    ...textStyles.bodySmall,
    color: 'rgba(255,255,255,0.75)',
    marginTop: spacing.xs,
  },
  headerIcon: {
    width: 44,
    height: 44,
    borderRadius: borderRadius.full,
    backgroundColor: colors.primary.main,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollView: { flex: 1 },
  content: { padding: spacing.base },
  sectionTitle: {
    ...textStyles.h4,
    color: colors.text.primary,
    marginBottom: spacing.base,
  },
  viagemCard: {
    backgroundColor: colors.background.paper,
    borderRadius: borderRadius.lg,
    padding: spacing.base,
    marginBottom: spacing.md,
    ...shadows.sm,
  },
  viagemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  viagemInfo: { flex: 1 },
  viagemTipoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.sm,
  },
  tipoBadge: {
    backgroundColor: colors.primary.lighter,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    borderRadius: borderRadius.sm,
  },
  viagemTipo: { ...textStyles.caption, color: colors.primary.dark, fontWeight: '600' },
  viagemHorario: { ...textStyles.h3, color: colors.text.primary },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  viagemData: { ...textStyles.bodySmall, color: colors.text.secondary },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.full,
    alignSelf: 'flex-start',
  },
  statusText: { ...textStyles.caption, fontWeight: '600' },

  // Capacity
  capacityWrap: {
    marginBottom: spacing.md,
  },
  barTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.neutral[200],
    overflow: 'hidden',
    marginBottom: spacing.xxs,
  },
  barFill: { height: 4, borderRadius: 2 },
  capacityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  capacityText: { ...textStyles.caption, color: colors.text.secondary, flex: 1 },
  quaseLotadoBadge: {
    backgroundColor: colors.warning.light,
    borderRadius: borderRadius.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  quaseLotadoText: {
    ...textStyles.caption,
    color: colors.warning.dark,
    fontWeight: '700',
    fontSize: 10,
  },

  confirmarButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.primary.main,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    minHeight: 48,
    ...shadows.xs,
  },
  confirmarButtonActive: { backgroundColor: colors.error.main },
  confirmarButtonDisabled: { opacity: 0.6 },
  presencaTravada: {
    ...textStyles.button,
    color: colors.success.main,
    textAlign: 'center',
    paddingVertical: spacing.md,
  },
  confirmarButtonText: { ...textStyles.button, color: colors.primary.contrast },
  detalhesButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    padding: spacing.sm,
    minHeight: 44,
  },
  detalhesButtonText: { ...textStyles.bodySmall, color: colors.primary.main, fontWeight: '600' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyState: { alignItems: 'center', padding: spacing.xxl, gap: spacing.base },
  emptyStateText: {
    ...textStyles.body,
    color: colors.text.secondary,
    textAlign: 'center',
  },
});

export default RotaAluno;
