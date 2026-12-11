import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import TelaSegura from '../../components/TelaSegura';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { alunoService } from '../../services';
import { getNaoLidas, getNotificacoes } from '../../services/notificacaoService';
import { useAuth } from '../../contexts/AuthContext';
import { borderRadius, colors, shadows, spacing, textStyles } from '../../theme';
import {
  ActionTile,
  Icon,
  IconNames,
  LoadingSpinner,
  PainelHeader,
  TripAlertBanner,
  TripHeroCard,
} from '../../components';
import { dayLabel } from '../../utils/dayLabel';
import { escolherViagemDeHoje } from '../../utils/viagemAluno';
import { proximasViagensDoPainel, saidaAtrasada } from '../../utils/proximaViagemPainel';
import { abreTelaDoOnibus, tomDaViagem } from '../../utils/cartaoDeViagem';
import { formatarHora } from '../../utils/formatarHora';
import { CACHE_VIAGENS_ALUNO, chaveDoCache, guardarCache, lerCache } from '../../utils/cacheTela';
import { horaCurta } from '../../utils/viagemPainel';
import AgoraCard from '../../components/AgoraCard';
import CarrosselViagens from '../../components/CarrosselViagens';
import CompartilharLocalizacao from '../../components/CompartilharLocalizacao';
import PresencaAcoes from '../../components/PresencaAcoes';
import { aceitaPresenca } from '../../utils/presenca';
import MiniMapaOnibus from '../../components/MiniMapaOnibus';
import type { TripAlert } from '../../components/TripAlertBanner';
import { unwrapItems } from '../../types';
import type { ViagemAgendaUI } from '../../services/alunoService';
import { withFabSpace } from '../../config/feedback';
import Tappable from '../../components/Tappable';

type RootParamList = Record<string, object | undefined>;
type Props = { navigation: NativeStackNavigationProp<RootParamList> };

type ProximaViagem = ViagemAgendaUI & { horario: string; status: string };

// Da lista de viagens saem as próximas do painel (até 3, para o carrossel) e a de hoje.
const painelDeViagens = (todasViagens: ViagemAgendaUI[]) => {
  const proximas: ProximaViagem[] = [];
  let hoje: ViagemAgendaUI | null = null;
  if (todasViagens.length > 0) {
    for (const viagem of proximasViagensDoPainel(todasViagens)) {
      proximas.push({
        ...viagem,
        horario: formatarHora(viagem.horario_inicio),
        status: viagem.status_confirmacao ? 'Confirmado' : 'Não confirmado',
      });
    }
    hoje = escolherViagemDeHoje(todasViagens);
  }
  return { proximas, hoje };
};

type DadosDoPainel = { rotas: ViagemAgendaUI[]; viagens: ViagemAgendaUI[] };

const DashboardAluno: React.FC<Props> = ({ navigation }) => {
  const { user, logout } = useAuth();
  const chavePainel = chaveDoCache((user as { id?: string } | null)?.id, 'painel-aluno');
  const chaveViagens = chaveDoCache((user as { id?: string } | null)?.id, CACHE_VIAGENS_ALUNO);
  // Último painel visto: aparece na hora e o novo substitui por trás, sem tela de carregando.
  const emCache = lerCache(chavePainel) as DadosDoPainel | undefined;
  const painelInicial = painelDeViagens(emCache ? emCache.viagens : []);

  const [rotasCadastradas, setRotasCadastradas] = useState<ViagemAgendaUI[]>(emCache ? emCache.rotas : []);
  const [proximasViagens, setProximasViagens] = useState<ProximaViagem[]>(painelInicial.proximas);
  const proximaViagem: ProximaViagem | null = proximasViagens.length > 0 ? proximasViagens[0] : null;
  const [todayTrip, setTodayTrip] = useState<ViagemAgendaUI | null>(painelInicial.hoje);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(!emCache);
  const [refreshing, setRefreshing] = useState(false);
  const [alert, setAlert] = useState<TripAlert | null>(null);
  const prevUnreadRef = useRef(0);

  const userRecord = user as Record<string, unknown>;
  const userStatus = userRecord?.status as string | undefined;
  const isPendingApproval = userStatus === 'PENDING_APPROVAL';
  const isAwaitingGuardian =
    userStatus === 'PENDING_SIGNUP' &&
    !!userRecord?.email_responsavel &&
    !userRecord?.guardian_consented_at;

  const loadNotifBadge = useCallback(async () => {
    try {
      const count = await getNaoLidas();
      if (count > prevUnreadRef.current && prevUnreadRef.current > 0) {
        // Só quando chegou aviso novo é que a lista (as mais novas) é buscada.
        const notifs = await getNotificacoes({ limit: 10 });
        const newest = notifs.find((n) => !n.enviada);
        if (newest) {
          const isUrgent = ['Iniciada', 'Cancelada', 'Aviso'].some((kw) =>
            newest.titulo.includes(kw),
          );
          if (isUrgent) {
            setAlert({
              id: newest.id,
              titulo: newest.titulo,
              mensagem: newest.mensagem,
              variant: newest.titulo.includes('Cancelada') ? 'error' : 'info',
              onPress: () => navigation.navigate('Notificacoes'),
            });
          }
        }
      }
      prevUnreadRef.current = count;
      setUnreadCount(count);
    } catch {
      // non-critical — badge just won't update
    }
  }, [navigation]);

  const loadData = useCallback(async () => {
    try {
      // As duas buscas não dependem uma da outra: vão juntas.
      const [respostaRotas, todasViagens] = await Promise.all([
        alunoService.listarMinhasRotas(),
        // A home só precisa das próximas: o resto a tela Viagens busca por páginas.
        alunoService.listarViagens({ limit: 10 }),
      ]);
      const rotas = unwrapItems(respostaRotas) as ViagemAgendaUI[];
      guardarCache(chavePainel, { rotas, viagens: todasViagens });
      guardarCache(chaveViagens, todasViagens);

      const painel = painelDeViagens(todasViagens);
      setRotasCadastradas(rotas);
      setProximasViagens(painel.proximas);
      setTodayTrip(painel.hoje);
    } catch {
      setProximasViagens([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [chavePainel, chaveViagens]);

  useEffect(() => {
    loadData();
    loadNotifBadge();
    const interval = setInterval(loadNotifBadge, 60_000);
    return () => clearInterval(interval);
  }, [loadData, loadNotifBadge]);

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
    loadNotifBadge();
  };

  const todayBannerConfig = (() => {
    if (!todayTrip) return null;
    // O cartão da próxima viagem já mostra esta mesma viagem cancelada com o motivo.
    if (proximaViagem && proximaViagem.id === todayTrip.id) return null;
    switch (todayTrip.status_viagem) {
      case 'CANCELADA':
        return {
          bg: colors.error.light,
          border: colors.error.main,
          text: colors.error.dark,
          icon: IconNames.close,
          label: 'Viagem de hoje cancelada',
          sub: todayTrip.motivo_cancelamento ? `Motivo: ${todayTrip.motivo_cancelamento}` : 'Entre em contato com o gestor',
          onPress: undefined,
        };
      default:
        return null;
    }
  })();

  // Viagem de hoje com ônibus para acompanhar abre direto o mapa; as outras abrem os detalhes.
  const abrirMapa = (viagem: ProximaViagem) => {
    const rota = (rotasCadastradas as unknown[]).find(
      (r: unknown) => (r as Record<string, unknown>).id === viagem.rota_id,
    ) ?? { id: viagem.rota_id, nome: viagem.rota_nome };
    navigation.navigate('LocalizacaoOnibus', { rota, viagem });
  };

  const abrirViagem = (viagem: ProximaViagem) => {
    if (abreTelaDoOnibus(viagem)) {
      abrirMapa(viagem);
      return;
    }
    const rota = (rotasCadastradas as unknown[]).find(
      (r: unknown) => (r as Record<string, unknown>).id === viagem.rota_id,
    );
    if (rota) navigation.navigate('DetalheViagem', { rota, viagem });
  };

  const emAndamento = todayTrip?.status_viagem === 'EM_ANDAMENTO';

  // Resposta "Desci" do diálogo do mini mapa: usa o cancelamento de presença de sempre.
  const desci = async (): Promise<boolean> => {
    if (!todayTrip?.id) return false;
    try {
      await alunoService.alterarPresencaViagem(todayTrip.id, false);
      setTodayTrip((prev) => (prev ? { ...prev, status_confirmacao: false } : prev));
      return true;
    } catch {
      return false;
    }
  };

  // Com a viagem em andamento, o mapa mostra ela; senão mostra a próxima.
  const abrirLocalizacao = () => {
    const viagem = emAndamento ? todayTrip : proximaViagem;
    if (!viagem) return;
    const rota =
      (rotasCadastradas as unknown[]).find(
        (r: unknown) => (r as Record<string, unknown>).id === viagem.rota_id,
      ) ?? { id: viagem.rota_id, nome: viagem.rota_nome };
    navigation.navigate('LocalizacaoOnibus', { rota, viagem });
  };

  const rotuloDaViagem = (viagem: ProximaViagem) => {
    const dia = dayLabel(viagem.data);
    let quando = `em ${dia}`;
    if (dia === 'HOJE') quando = 'hoje';
    if (dia === 'AMANHÃ') quando = 'amanhã';
    let confirmada = viagem.status === 'Confirmado' ? 'confirmada' : 'não confirmada';
    if (viagem.status_viagem === 'CANCELADA') {
      confirmada = viagem.motivo_cancelamento ? `cancelada, motivo: ${viagem.motivo_cancelamento}` : 'cancelada';
    }
    const rota = (viagem.rota_nome ?? 'Rota').replace(/→/g, 'para');
    return `Viagem ${quando} às ${viagem.horario}, ${rota}, ${confirmada}`;
  };

  // Um cartão do carrossel: etiqueta de data colorida, horário, rota e botões de presença.
  const cartaoDaViagem = (viagem: ProximaViagem) => {
    const cancelada = viagem.status_viagem === 'CANCELADA';
    const confirmada = viagem.status === 'Confirmado';
    let subtitulo: string | undefined;
    if (cancelada) {
      subtitulo = viagem.motivo_cancelamento
        ? `Não vai acontecer: ${viagem.motivo_cancelamento}`
        : 'Esta viagem não vai acontecer';
    } else if (saidaAtrasada(viagem)) {
      subtitulo = `Saída prevista às ${viagem.horario}`;
    }
    return (
      <TripHeroCard
        dayLabel={dayLabel(viagem.data)}
        tom={tomDaViagem(viagem)}
        preencher
        time={viagem.horario}
        statusLabel={cancelada ? 'Cancelada' : viagem.status}
        statusColor={cancelada ? colors.error.dark : confirmada ? colors.success.main : colors.warning.main}
        statusIcon={cancelada ? IconNames.error : confirmada ? IconNames.checkCircle : IconNames.warning}
        title={viagem.rota_nome ?? 'Rota'}
        subtitle={subtitulo}
        fundo={cancelada ? '#9F1D1D' : undefined}
        accessibilityLabel={rotuloDaViagem(viagem)}
        onPress={() => abrirViagem(viagem)}>
        {aceitaPresenca(viagem.status_viagem) ? (
          <PresencaAcoes
            key={viagem.id}
            viagem={viagem}
            confirmadaInicial={!!viagem.status_confirmacao}
            onMudou={(c) =>
              setProximasViagens((lista) =>
                lista.map((item) =>
                  item.id === viagem.id
                    ? { ...item, status_confirmacao: c, status: c ? 'Confirmado' : 'Não confirmado' }
                    : item,
                ),
              )
            }
          />
        ) : null}
      </TripHeroCard>
    );
  };

  if (loading) {
    return (
      <TelaSegura style={styles.container}>
        <PainelHeader
          perfil="Aluno"
          unreadCount={unreadCount}
          onBellPress={() => navigation.navigate('Notificacoes')}
          onOpenConfig={() => navigation.navigate('ConfigNotificacoesAluno')}
        />
        <LoadingSpinner
          fullScreen
          message="Carregando suas informações..."
          color={colors.secondary.main}
          accessibilityLabel="Carregando painel do aluno"
        />
      </TelaSegura>
    );
  }

  if (isAwaitingGuardian || isPendingApproval) {
    const isGuardian = isAwaitingGuardian;
    return (
      <TelaSegura style={styles.container}>
        <View style={styles.blockedRoot}>
          <View style={styles.blockedIconWrap}>
            <Icon
              name={isGuardian ? 'mail-outline' : IconNames.schedule}
              size="xl"
              color={isGuardian ? colors.warning.dark : colors.primary.main}
              style={undefined}
            />
          </View>

          <Text style={styles.blockedTitle}>
            {isGuardian ? 'Aguardando responsável' : 'Cadastro em análise'}
          </Text>

          <Text style={styles.blockedBody}>
            {isGuardian
              ? `Um e-mail de autorização foi enviado para ${userRecord?.email_responsavel as string}. O responsável precisa confirmar antes de você continuar.`
              : 'Seu responsável já autorizou o cadastro. O gestor municipal está analisando sua solicitação e você será avisado quando for aprovado.'}
          </Text>

          {isGuardian && (
            <View style={styles.blockedHint}>
              <Icon name="info-outline" size="sm" color={colors.text.hint} style={undefined} />
              <Text style={styles.blockedHintText}>
                Não recebeu? Peça ao responsável para verificar a caixa de spam.
              </Text>
            </View>
          )}

          <Tappable
            style={styles.blockedLogoutBtn}
            onPress={() => void logout()}
            accessibilityRole="button"
            accessibilityLabel="Sair da conta">
            <Icon name="logout" size="sm" color={colors.text.secondary} style={undefined} />
            <Text style={styles.blockedLogoutText}>Sair da conta</Text>
          </Tappable>
        </View>
      </TelaSegura>
    );
  }

  return (
    <TelaSegura style={styles.container}>
      <TripAlertBanner alert={alert} onDismiss={() => setAlert(null)} />

      <ScrollView
        contentContainerStyle={withFabSpace()}
        style={styles.scrollView}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[colors.primary.main]}
            tintColor={colors.primary.main}
          />
        }>
        <PainelHeader
          perfil="Aluno"
          unreadCount={unreadCount}
          onBellPress={() => navigation.navigate('Notificacoes')}
          onOpenConfig={() => navigation.navigate('ConfigNotificacoesAluno')}
        />

        {/* Today's Trip Banner */}
        {todayBannerConfig && (
          <Tappable
            style={[
              styles.todayBanner,
              {
                backgroundColor: todayBannerConfig.bg,
                borderColor: todayBannerConfig.border,
              },
            ]}
            onPress={todayBannerConfig.onPress}
            disabled={!todayBannerConfig.onPress}
            activeOpacity={0.8}
            accessible
            accessibilityRole={todayBannerConfig.onPress ? 'button' : 'text'}
            accessibilityLabel={`${todayBannerConfig.label}. ${todayBannerConfig.sub}`}>
            <View
              style={[
                styles.todayBannerIcon,
                { backgroundColor: todayBannerConfig.border + '20' },
              ]}>
              <Icon
                name={todayBannerConfig.icon}
                size="lg"
                color={todayBannerConfig.border}
                accessibilityElementsHidden
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.todayBannerLabel, { color: todayBannerConfig.text }]}>
                {todayBannerConfig.label}
              </Text>
              <Text style={[styles.todayBannerSub, { color: todayBannerConfig.text }]}>
                {todayBannerConfig.sub}
              </Text>
            </View>
            {todayBannerConfig.onPress && (
              <Icon
                name={IconNames.chevronRight}
                size="md"
                color={todayBannerConfig.border}
                accessibilityElementsHidden
              />
            )}
          </Tappable>
        )}

        {/* Ônibus a caminho */}
        {emAndamento && todayTrip && (
          <AgoraCard
            rotaNome={todayTrip.rota_nome ?? 'Rota'}
            hora={horaCurta(todayTrip.horario_inicio)}
            onPress={abrirLocalizacao}>
            <MiniMapaOnibus
              rotaId={todayTrip.rota_id}
              sentido={todayTrip.tipo}
              viagemId={todayTrip.id}
              embarqueId={todayTrip.ponto_embarque_id}
              confirmada={!!todayTrip.status_confirmacao}
              statusViagem={todayTrip.status_viagem}
              aoDesci={desci}
              onPress={abrirLocalizacao}
            />
            {/* Quem ainda não confirmou precisa poder confirmar com a viagem já em andamento. */}
            <PresencaAcoes
              key={`${todayTrip.id}-${!!todayTrip.status_confirmacao}`}
              viagem={todayTrip}
              confirmadaInicial={!!todayTrip.status_confirmacao}
              onMudou={(c) => setTodayTrip((prev) => (prev ? { ...prev, status_confirmacao: c } : prev))}
            />
            {todayTrip.status_confirmacao ? (
              <CompartilharLocalizacao viagemId={todayTrip.id} compacto aoComecar={() => abrirLocalizacao()} />
            ) : null}
          </AgoraCard>
        )}

        {/* Próximas viagens: deslizar para o lado mostra as seguintes (até 3) */}
        {proximasViagens.length > 0 && <CarrosselViagens itens={proximasViagens} renderItem={cartaoDaViagem} />}

        {/* Demo: quem já está no ônibus compartilha daqui e cai direto no mapa. Fica fora dos cartões
            para eles terem todos a mesma altura, e só vale para a viagem de hoje (a primeira). Some
            sozinho com a chave desligada. */}
        {proximaViagem && proximaViagem.status_confirmacao && tomDaViagem(proximaViagem) === 'hoje' ? (
          <View style={styles.compartilharDaHome}>
            <CompartilharLocalizacao
              viagemId={proximaViagem.id}
              compacto
              sobreFundoClaro
              aoComecar={() => abrirMapa(proximaViagem)}
            />
          </View>
        ) : null}

        {/* Enrolled Routes */}
        <View style={styles.rotasSection}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle} accessibilityRole="header">
              Minhas rotas
            </Text>
            <Tappable navega
              style={styles.verTodasButton}
              onPress={() => navigation.navigate('SelecaoRotas')}
              accessibilityRole="button"
              accessibilityLabel="Ver todas as rotas">
              <Text style={styles.verTodasText}>Ver todas</Text>
              <Icon name={IconNames.chevronRight} size="sm" color={colors.secondary.main} accessibilityElementsHidden />
            </Tappable>
          </View>

          {rotasCadastradas.length > 0 ? (
            (rotasCadastradas as unknown[]).map((rota: unknown) => {
              const r = rota as Record<string, unknown>;
              return (
                <Tappable navega
                  key={r.id as string}
                  style={styles.rotaCard}
                  onPress={() => navigation.navigate('RotaAluno', { rota })}
                  accessibilityRole="button"
                  accessibilityLabel={`Rota ${r.nome as string}`}>
                  <View style={styles.rotaIconContainer}>
                    <Icon name={IconNames.route} size="lg" color={colors.primary.main} accessibilityElementsHidden />
                  </View>
                  <View style={styles.rotaInfo}>
                    <Text style={styles.rotaNome}>{r.nome as string}</Text>
                    {r.municipio_nome ? (
                      <Text style={styles.rotaBairro}>
                        {`${r.municipio_nome as string}${r.municipio_uf ? ` - ${r.municipio_uf as string}` : ''}`}
                      </Text>
                    ) : null}
                  </View>
                  <Icon name={IconNames.chevronRight} size="md" color={colors.neutral[400]} accessibilityElementsHidden />
                </Tappable>
              );
            })
          ) : (
            <View style={styles.emptyState}>
              <View style={styles.emptyIconContainer}>
                <Icon name={IconNames.route} size="huge" color={colors.neutral[300]} accessibilityElementsHidden />
              </View>
              <Text style={styles.emptyStateTitle}>Nenhuma rota cadastrada</Text>
              <Text style={styles.emptyStateText}>
                Você ainda não está inscrito em nenhuma rota de transporte escolar
              </Text>
              <Tappable navega
                style={styles.emptyStateButton}
                onPress={() => navigation.navigate('SelecaoRotas')}
                accessibilityRole="button"
                accessibilityLabel="Ver rotas disponíveis">
                <Icon name={IconNames.add} size="md" color={colors.primary.contrast} accessibilityElementsHidden />
                <Text style={styles.emptyStateButtonText}>Ver rotas disponíveis</Text>
              </Tappable>
            </View>
          )}
        </View>

        <View style={{ height: spacing.xxl }} />
      </ScrollView>
    </TelaSegura>
  );
};

const styles = StyleSheet.create({
  compartilharDaHome: { marginHorizontal: spacing.base, marginBottom: spacing.sm },
  container: {
    flex: 1,
    backgroundColor: colors.background.default,
  },
  scrollView: { flex: 1 },

  // Header

  // Today Banner
  todayBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginHorizontal: spacing.base,
    marginTop: spacing.base,
    padding: spacing.base,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    ...shadows.sm,
  },
  todayBannerIcon: {
    width: 44,
    height: 44,
    borderRadius: borderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  todayBannerLabel: {
    ...textStyles.h5,
    fontWeight: '700',
  },
  todayBannerSub: {
    ...textStyles.bodySmall,
    marginTop: spacing.xxs,
  },

  // Próxima Viagem Card

  // Capacity

  // Quick Actions
  botoesRapidos: {
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    marginTop: spacing.lg,
    marginBottom: spacing.base,
  },

  // Routes
  rotasSection: {
    paddingHorizontal: spacing.base,
    marginBottom: spacing.lg,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.base,
  },
  sectionTitle: {
    ...textStyles.h4,
    color: colors.text.primary,
  },
  verTodasButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 44,
  },
  verTodasText: {
    ...textStyles.bodySmall,
    color: colors.secondary.main,
    fontWeight: '600',
  },
  rotaCard: {
    backgroundColor: colors.background.paper,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    marginBottom: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    ...shadows.sm,
    minHeight: 84,
  },
  rotaIconContainer: {
    width: 56,
    height: 56,
    borderRadius: borderRadius.md,
    backgroundColor: colors.neutral[100],
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  rotaInfo: { flex: 1 },
  rotaNome: {
    ...textStyles.h5,
    color: colors.text.primary,
    marginBottom: spacing.xxs,
  },
  rotaBairro: {
    ...textStyles.bodySmall,
    color: colors.text.secondary,
  },

  // Empty State
  emptyState: {
    alignItems: 'center',
    padding: spacing.xxl,
    backgroundColor: colors.background.paper,
    borderRadius: borderRadius.lg,
    ...shadows.sm,
  },
  emptyIconContainer: { marginBottom: spacing.base },
  emptyStateTitle: {
    ...textStyles.h4,
    color: colors.text.primary,
    marginBottom: spacing.sm,
  },
  emptyStateText: {
    ...textStyles.body,
    color: colors.text.secondary,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  emptyStateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.primary.main,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    ...shadows.sm,
    minHeight: 48,
  },
  emptyStateButtonText: {
    ...textStyles.button,
    color: colors.primary.contrast,
  },

  // Blocked state (PENDING_SIGNUP guardian / PENDING_APPROVAL)
  blockedRoot: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    gap: spacing.lg,
  },
  blockedIconWrap: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: colors.warning.light,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  blockedTitle: {
    ...textStyles.h3,
    color: colors.text.primary,
    textAlign: 'center',
  },
  blockedBody: {
    ...textStyles.body,
    color: colors.text.secondary,
    textAlign: 'center',
    lineHeight: 22,
  },
  blockedHint: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
    backgroundColor: colors.neutral[100],
    borderRadius: borderRadius.md,
    padding: spacing.md,
  },
  blockedHintText: {
    ...textStyles.bodySmall,
    color: colors.text.hint,
    flex: 1,
    lineHeight: 18,
  },
  blockedLogoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xl,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xl,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: colors.neutral[300],
  },
  blockedLogoutText: {
    ...textStyles.body,
    color: colors.text.secondary,
  },

  // Config
  configButton: {
    marginHorizontal: spacing.base,
    padding: spacing.base,
    backgroundColor: colors.background.paper,
    borderRadius: borderRadius.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    ...shadows.xs,
    minHeight: 56,
  },
  configButtonText: {
    ...textStyles.body,
    color: colors.text.secondary,
    flex: 1,
  },
});

export default DashboardAluno;
