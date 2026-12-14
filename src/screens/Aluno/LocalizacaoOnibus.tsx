import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  PanResponder,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import TelaSegura from '../../components/TelaSegura';
import { useToast } from '../../components/Toast';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { borderRadius, colors, shadows, spacing, textStyles } from '../../theme';
import Icon, { IconNames } from '../../components/Icon';
import SubHeader from '../../components/SubHeader';
import { motoristaService } from '../../services/motoristaService';
import { alunoService } from '../../services';
import { LocationMap, useRotaPlanejada, paradasRestantesPorProximidade } from '../../features/map/index';
import { temDestaque } from '../../features/map/utils/marcadoresParadas';
import { guardarParadas, guardarPosicaoDoOnibus, lerParadas, lerPosicaoRecente, semAsParadas } from '../../utils/mapaDaViagem';
import { escutarCompartilhamento, viagemCompartilhando } from '../../services/compartilharLocalizacao';
import { travarZoomDaPagina } from '../../utils/travarZoomDaPagina';
import DialogoConfirmacao from '../../components/DialogoConfirmacao';
import EscolhaPontoSheet from '../../components/EscolhaPontoSheet';
import { aceitaPresenca } from '../../utils/presenca';
import { usePresencaViagem } from '../../hooks/usePresencaViagem';
import { useABordo } from '../../hooks/useABordo';
import { distanciaMetros as haversineMetros, posicaoMudou } from '../../utils/coordenadas';
import { unwrapItems } from '../../types';
import type { PontoFlatResponse } from '../../types';
import { mesmaLista, paradasPendentes } from '../../utils/paradasPendentes';
import { manterTelaAcesa } from '../../utils/telaAcesa';
import CompartilharLocalizacao from '../../components/CompartilharLocalizacao';

type RootParamList = Record<string, object | undefined>;
type Props = {
  navigation: NativeStackNavigationProp<RootParamList>;
  route: RouteProp<
    {
      LocalizacaoOnibus: {
        rota: Record<string, unknown>;
        viagem: Record<string, unknown>;
      };
    },
    'LocalizacaoOnibus'
  >;
};

interface LatLng {
  latitude: number;
  longitude: number;
}

type EstadoOnibus = 'movimento' | 'parado' | 'semSinal' | 'aBordo';

// Distância mínima entre duas leituras para o ônibus contar como andando. Abaixo
// disso é ruído de GPS: a viagem da demonstração anda uns 16 m entre leituras.
const PARADO_M = 5;
const SEM_SINAL_S = 60;
// Posições que andam menos que isso não redesenham o marcador nem reenviam comando ao mapa.
const TOLERANCIA_ONIBUS_M = 1;
// Enquanto não confirmou, a tela relê a agenda nesse intervalo para ver a confirmação automática.
const RELER_AGENDA_MS = 60_000;

export function estadoPorLeitura(
  anterior: LatLng | null,
  atual: LatLng,
  atrasoS: number,
): EstadoOnibus {
  if (atrasoS > SEM_SINAL_S) return 'semSinal';
  if (!anterior) return 'movimento';
  const andou = haversineMetros(
    anterior.latitude,
    anterior.longitude,
    atual.latitude,
    atual.longitude,
  );
  return andou < PARADO_M ? 'parado' : 'movimento';
}

const ESTADOS: Record<EstadoOnibus, { texto: string; cor: string }> = {
  movimento: { texto: 'Em movimento', cor: colors.success.main },
  parado: { texto: 'Ônibus parado', cor: colors.warning.main },
  semSinal: { texto: 'Sem sinal do ônibus', cor: colors.text.disabled },
  aBordo: { texto: 'Você está a bordo', cor: colors.success.main },
};

function etaMinutos(distanciaMetros: number): number {
  const km = distanciaMetros / 1000;
  return Math.max(1, Math.round((km / 25) * 60));
}

// Lembra na sessão se o painel de informações está recolhido.
let painelRecolhidoNaSessao = false;

const LocalizacaoOnibus: React.FC<Props> = ({ navigation, route }) => {
  const { rota, viagem } = route?.params || {};
  // O mini mapa da Home acabou de buscar as paradas e a posição do ônibus: a tela abre com eles,
  // sem spinner, e o dado novo chega por trás. A posição só vale se for recente.
  const posicaoInicial = useRef(lerPosicaoRecente((viagem?.id ?? viagem?.viagem_id) as string | undefined)).current;
  const [alturaCabecalho, setAlturaCabecalho] = useState(0);
  const [alturaPainel, setAlturaPainel] = useState(0);

  const [posicaoMotorista, setPosicaoMotorista] = useState<LatLng | null>(posicaoInicial);
  const [loading, setLoading] = useState(posicaoInicial === null);
  const [distanciaMetros, setDistanciaMetros] = useState<number | null>(null);
  const [pontosDaRota, setPontosRota] = useState<PontoFlatResponse[]>(
    () => (lerParadas(rota?.id as string | undefined, viagem?.tipo as string | undefined) as PontoFlatResponse[] | undefined) ?? [],
  );
  const [proximoPonto, setProximoPonto] = useState<PontoFlatResponse | null>(null);
  // Instituições sem aluno confirmado nesta viagem, vindas junto com a posição do ônibus.
  const [semAluno, setSemAluno] = useState<string[]>([]);
  const pontosRota = useMemo(
    () => semAsParadas(pontosDaRota, semAluno) as PontoFlatResponse[],
    [pontosDaRota, semAluno],
  );
  useEffect(() => travarZoomDaPagina(), []);
  // Paradas em que o motorista já chegou, vindas do backend junto com a posição do ônibus.
  const [visitados, setVisitados] = useState<string[]>([]);
  const [estadoOnibus, setEstadoOnibus] = useState<EstadoOnibus>('semSinal');
  const [mostrarEstado, setMostrarEstado] = useState(false);
  const [centralizarTick, setCentralizarTick] = useState(0);
  const [recolhido, setRecolhido] = useState(painelRecolhidoNaSessao);

  const definirRecolhido = (valor: boolean) => {
    painelRecolhidoNaSessao = valor;
    setRecolhido(valor);
  };
  // Alça do painel: toque alterna; arrastar para baixo recolhe, para cima expande.
  const recolhidoRef = useRef(recolhido);
  recolhidoRef.current = recolhido;
  const alca = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderRelease: (_e, g) => {
        if (Math.abs(g.dy) < 8) definirRecolhido(!recolhidoRef.current);
        else definirRecolhido(g.dy > 0);
      },
    }),
  ).current;
  const posicaoAnterior = useRef<LatLng | null>(null);

  const viagemId = (viagem?.id ?? viagem?.viagem_id) as string | undefined;
  const rotaId = rota?.id as string | undefined;

  // A tela do aluno acompanha o ônibus ao vivo: não deixa o celular apagar enquanto está aberta.
  useEffect(() => manterTelaAcesa(), []);

  // Load route stops
  useEffect(() => {
    if (!rotaId) return;
    alunoService
      .listarPontosRota(rotaId, viagem?.tipo as string | undefined)
      .then(unwrapItems)
      .then((pontos) => {
        setPontosRota(pontos as PontoFlatResponse[]);
        guardarParadas(rotaId, viagem?.tipo as string | undefined, pontos);
      })
      .catch(() => setPontosRota((atual) => atual));
  }, [rotaId, viagem?.tipo]);

  const statusViagem = viagem?.status_viagem as string | undefined;
  const presenca = usePresencaViagem(
    viagem as { id?: string; rota_id?: string },
    !!viagem?.status_confirmacao,
  );
  const { confirmada, setConfirmada, cancelar } = presenca;
  // Só as paradas do aluno em destaque; as outras ficam escondidas até ele pedir para ver todas.
  const embarqueId = presenca.folhaProps.inicial.embarqueId ?? null;
  const destinoId = presenca.folhaProps.inicial.desembarqueId ?? null;
  const [mostrarTodas, setMostrarTodas] = useState(false);
  const temParadasDoAluno = temDestaque(pontosRota as never, embarqueId, destinoId);
  const toast = useToast();
  const alternarParadas = () => {
    toast.info(mostrarTodas ? 'Mostrando só as suas paradas' : 'Mostrando todas as paradas da rota');
    setMostrarTodas((v) => !v);
  };
  // O mapa segue o ônibus até o aluno arrastar ou dar zoom; aí aparece o botão para voltar a seguir.
  const [seguindo, setSeguindo] = useState(true);

  // A confirmação automática acontece depois que a tela abriu: relê a agenda até confirmar.
  useEffect(() => {
    if (confirmada || statusViagem !== 'EM_ANDAMENTO' || !viagemId) return;
    const reler = () => {
      alunoService
        .listarViagens()
        .then((lista) => {
          for (const v of lista) {
            if (v.id === viagemId && v.status_confirmacao) setConfirmada(true);
          }
        })
        .catch(() => {});
    };
    reler();
    const intervalo = setInterval(reler, RELER_AGENDA_MS);
    return () => clearInterval(intervalo);
  }, [confirmada, statusViagem, viagemId, setConfirmada]);

  const { aBordo, posicaoAluno, dialogoProps } = useABordo({
    viagemId,
    confirmada,
    statusViagem,
    gpsSempre: true,
    aoDesci: cancelar,
  });
  const [compartilhando, setCompartilhando] = useState(!!viagemId && viagemCompartilhando() === viagemId);
  useEffect(
    () => escutarCompartilhamento((atual) => setCompartilhando(!!viagemId && atual.viagemId === viagemId)),
    [viagemId],
  );
  // A bordo, ou compartilhando, o ônibus é desenhado na posição do próprio aluno e o ponto azul some:
  // a posição que volta do servidor chega atrasada e o ponto ficava separado do ônibus.
  const noOnibus = aBordo || (compartilhando && !!posicaoAluno);
  const posicaoOnibusMapa = noOnibus ? posicaoAluno : posicaoMotorista;

  // Rota planejada a partir da posicao do onibus que o servidor ja entrega. A posicao do aluno
  // nunca sai do aparelho, nem como origem do trajeto pedido ao servico de rotas.
  const pontosPendentes = paradasPendentes(pontosRota, visitados) as PontoFlatResponse[];
  const rotaPlanejada = useRotaPlanejada(
    posicaoMotorista,
    paradasRestantesPorProximidade(pontosPendentes, posicaoOnibusMapa),
    statusViagem === 'EM_ANDAMENTO',
  );

  // Derive next stop from bus position
  useEffect(() => {
    if (!posicaoOnibusMapa || pontosRota.length === 0) {
      setProximoPonto(null);
      return;
    }
    const withDist = pontosPendentes
      .map((p) => {
        const pp = p as Record<string, unknown>;
        const lat = pp.latitude as number | undefined;
        const lon = pp.longitude as number | undefined;
        if (lat == null || lon == null) return null;
        return {
          ponto: p,
          dist: haversineMetros(posicaoOnibusMapa.latitude, posicaoOnibusMapa.longitude, lat, lon),
        };
      })
      .filter(Boolean) as { ponto: PontoFlatResponse; dist: number }[];

    if (withDist.length === 0) {
      setProximoPonto(null);
      return;
    }
    const nearest = withDist.reduce((a, b) => (a.dist < b.dist ? a : b));
    setProximoPonto(nearest.ponto);
  }, [posicaoOnibusMapa, pontosRota, visitados]);

  const buscarLocalizacao = useCallback(async () => {
    // Sem presença confirmada o servidor recusa: não pergunta, e o painel pede a confirmação.
    if (!viagemId || !confirmada) {
      setLoading(false);
      return;
    }
    try {
      const dados = await motoristaService.obterLocalizacao(viagemId, { semErro: true });
      const loc = dados as unknown as Record<string, number>;
      const novosSemAluno = (dados as unknown as { pontos_sem_aluno?: string[] }).pontos_sem_aluno ?? [];
      setSemAluno((atual) => (mesmaLista(atual, novosSemAluno) ? atual : novosSemAluno));
      // Viagem que ainda não começou, ou que ainda não tem GPS, responde 200 sem posição.
      if (typeof loc.latitude !== 'number' || typeof loc.longitude !== 'number') {
        setEstadoOnibus('semSinal');
        return;
      }
      const nova = { latitude: loc.latitude, longitude: loc.longitude };
      guardarPosicaoDoOnibus(viagemId, nova);
      const enviadoEm = (dados as unknown as Record<string, string>).atualizado_em;
      const atrasoS = enviadoEm ? (Date.now() - new Date(enviadoEm).getTime()) / 1000 : 0;
      const anterior = posicaoAnterior.current;
      posicaoAnterior.current = nova;
      const novosVisitados = (loc as unknown as { pontos_visitados?: string[] }).pontos_visitados ?? [];
      setVisitados((atual) => (mesmaLista(atual, novosVisitados) ? atual : novosVisitados));
      setPosicaoMotorista((atual) =>
        posicaoMudou(atual, nova, TOLERANCIA_ONIBUS_M) ? nova : atual,
      );
      setEstadoOnibus(estadoPorLeitura(anterior, nova, atrasoS));
    } catch {
      // Mantém a última posição na tela, mas o selo passa a dizer que não há sinal.
      setEstadoOnibus('semSinal');
    } finally {
      setLoading(false);
    }
  }, [viagemId, confirmada]);

  // A bordo a posição vem do GPS local e o polling do motorista para (economiza requisições). Uma
  // consulta ainda sai, pelas paradas fora do trajeto.
  useEffect(() => {
    buscarLocalizacao();
    if (aBordo) return;
    const interval = setInterval(buscarLocalizacao, 5_000);
    return () => clearInterval(interval);
  }, [buscarLocalizacao, aBordo]);

  useEffect(() => {
    if (aBordo || !posicaoMotorista || !posicaoAluno) return;
    const metros = haversineMetros(
      posicaoAluno.latitude,
      posicaoAluno.longitude,
      posicaoMotorista.latitude,
      posicaoMotorista.longitude,
    );
    setDistanciaMetros(metros);
  }, [aBordo, posicaoMotorista, posicaoAluno]);

  if (!rota || !viagem) {
    return (
      <TelaSegura style={styles.container}>
        <SubHeader titulo="Localização" onBack={() => navigation.goBack()} />
        <View style={styles.emptyContent}>
          <Icon name={IconNames.warning} size="xxl" color={colors.warning.main} />
          <Text style={styles.emptyText}>Dados da rota não disponíveis</Text>
        </View>
      </TelaSegura>
    );
  }

  const estadoExibido: EstadoOnibus = noOnibus ? 'aBordo' : estadoOnibus;
  const etaParaOnibus =
    distanciaMetros != null ? etaMinutos(distanciaMetros) : null;
  const etaParaProximoPonto =
    posicaoOnibusMapa && proximoPonto
      ? (() => {
          const pp = proximoPonto as Record<string, unknown>;
          const lat = pp.latitude as number | undefined;
          const lon = pp.longitude as number | undefined;
          if (lat == null || lon == null) return null;
          const d = haversineMetros(posicaoOnibusMapa.latitude, posicaoOnibusMapa.longitude, lat, lon);
          return etaMinutos(d);
        })()
      : null;

  return (
    <TelaSegura style={styles.container}>
      {/* Mapa de fundo, ocupando a tela inteira */}
      <View style={styles.mapaFundo}>
        {loading ? (
          <View style={styles.mapLoading}>
            <ActivityIndicator size="large" color={colors.primary.main} />
            <Text style={styles.mapLoadingText}>Buscando localização do ônibus...</Text>
          </View>
        ) : (
          <LocationMap
            pontosRota={pontosRota}
            posicaoOnibus={posicaoOnibusMapa}
            proximaParadaId={
              proximoPonto ? ((proximoPonto as Record<string, unknown>).id as string) : null
            }
            posicaoAluno={noOnibus ? null : posicaoAluno}
            rotaCoordenadas={rotaPlanejada}
            margemSuperior={alturaCabecalho}
            margemInferior={alturaPainel}
            centralizarTick={centralizarTick}
            onSeguirChange={setSeguindo}
            embarqueId={embarqueId}
            destinoId={destinoId}
            paradasVisitadasIds={visitados}
            mostrarTodasParadas={mostrarTodas}
          />
        )}
      </View>

      {/* Estado do ônibus, sobre o mapa */}
      <TouchableOpacity
        style={[styles.bolhaEstado, { top: alturaCabecalho + 12 }]}
        onPress={() => setMostrarEstado((v) => !v)}
        accessibilityRole="button"
        accessibilityLabel={`Estado: ${ESTADOS[estadoExibido].texto}`}>
        <View style={[styles.bolhaPonto, { backgroundColor: ESTADOS[estadoExibido].cor }]} />
        {mostrarEstado && <Text style={styles.bolhaTexto}>{ESTADOS[estadoExibido].texto}</Text>}
      </TouchableOpacity>

      {/* Só aparece com paradas do aluno em destaque: alterna entre as dele e todas. Fica ao lado do
          botão de centralizar; aceso quando mostra todas, e um aviso rápido diz o que mudou. */}
      {temParadasDoAluno && (
        <TouchableOpacity
          style={[
            styles.botaoRedondo,
            styles.botaoParadas,
            { bottom: alturaPainel + spacing.base + 52 + spacing.sm },
            mostrarTodas && styles.botaoParadasAceso,
          ]}
          onPress={alternarParadas}
          accessibilityRole="button"
          accessibilityState={{ selected: mostrarTodas }}
          accessibilityLabel={mostrarTodas ? 'Mostrar só as minhas paradas' : 'Ver todas as paradas'}>
          <Icon name="layers" size="lg" color={mostrarTodas ? '#FFFFFF' : colors.solid.blue} />
        </TouchableOpacity>
      )}

      {/* O mapa parou de seguir o ônibus porque o aluno mexeu nele */}
      {!seguindo && !!posicaoOnibusMapa && (
        <TouchableOpacity
          style={[styles.pilulaMapa, { bottom: alturaPainel + spacing.base }]}
          onPress={() => setCentralizarTick((n) => n + 1)}
          accessibilityRole="button"
          accessibilityLabel="Voltar a seguir o ônibus">
          <Icon name={IconNames.myLocation} size="sm" color={colors.solid.blue} />
          <Text style={styles.pilulaMapaTexto}>Voltar a seguir o ônibus</Text>
        </TouchableOpacity>
      )}

      {/* Minha posição: centraliza o mapa no ônibus e volta a seguí-lo */}
      <TouchableOpacity
        style={[styles.minhaPosicao, { bottom: alturaPainel + spacing.base }, !posicaoOnibusMapa && styles.minhaPosicaoApagada]}
        onPress={() => setCentralizarTick((n) => n + 1)}
        disabled={!posicaoOnibusMapa}
        accessibilityRole="button"
        accessibilityState={{ disabled: !posicaoOnibusMapa }}
        accessibilityLabel="Centralizar no ônibus">
        <Icon name={IconNames.myLocation} size="lg" color="#FFFFFF" />
      </TouchableOpacity>

      {/* Cabeçalho no padrão do app (SubHeader), flutuando sobre o mapa */}
      <View style={styles.cabecalhoFlutuante} onLayout={(e) => setAlturaCabecalho(e.nativeEvent.layout.height)}>
        <SubHeader
          titulo="Localização"
          subtitulo={rota.nome as string}
          onBack={() => navigation.goBack()}
          direita={
            // Quem chegou direto do cartão da home vai aos detalhes por aqui.
            <TouchableOpacity
              style={styles.botaoDetalhes}
              onPress={() => navigation.navigate('DetalheViagem', { rota, viagem })}
              accessibilityRole="button"
              accessibilityLabel="Detalhes da viagem">
              <Icon name={IconNames.info} size="md" color={colors.primary.contrast} />
            </TouchableOpacity>
          }
        />
      </View>

      {/* Info Panel */}
      <View
        style={styles.infoPanel}
        onLayout={(e) => setAlturaPainel(e.nativeEvent.layout.height)}>
        {/* Alça: toque ou arraste recolhe e expande o painel */}
        <View
          style={styles.alca}
          {...alca.panHandlers}
          accessible
          accessibilityRole="button"
          accessibilityLabel={recolhido ? 'Expandir painel de informações' : 'Recolher painel de informações'}>
          <Icon
            name={recolhido ? IconNames.expandLess : IconNames.expandMore}
            size="md"
            color={colors.text.secondary}
          />
          {recolhido ? (
            <Text style={styles.alcaResumo} numberOfLines={1}>
              {etaParaProximoPonto != null
                ? `Próxima parada ~${etaParaProximoPonto} min`
                : etaParaOnibus != null
                ? `Ônibus a ~${etaParaOnibus} min`
                : 'Informações do ônibus'}
            </Text>
          ) : null}
        </View>

        {!confirmada && aceitaPresenca(statusViagem ?? 'AGENDADA') ? (
          <View style={styles.semPresenca}>
            <Text style={styles.semPresencaTexto}>Confirme sua presença para ver o ônibus</Text>
            <TouchableOpacity
              style={styles.semPresencaBotao}
              onPress={presenca.confirmar}
              disabled={presenca.salvando}
              accessibilityRole="button"
              accessibilityLabel="Confirmar presença nesta viagem">
              <Icon name={IconNames.checkCircle} size="md" color="#FFFFFF" />
              <Text style={styles.semPresencaBotaoTexto}>Confirmar presença</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {!recolhido && confirmada && (
          <>
        <CompartilharLocalizacao viagemId={viagemId} />
        {/* Próxima parada, cabeçalho do painel */}
        {proximoPonto && etaParaProximoPonto != null && (
          <>
            <View
              style={styles.proximaParada}
              accessible
              accessibilityLabel={`Próxima parada: ${(proximoPonto as Record<string, unknown>).apelido as string}, estimativa de ${etaParaProximoPonto} minutos`}>
              <View style={styles.proximaIcone}>
                <Icon name={IconNames.location} size="md" color={colors.primary.main} />
              </View>
              <View style={styles.proximaTextos}>
                <Text style={styles.proximaRotulo}>PRÓXIMA PARADA</Text>
                <Text style={styles.proximaNome} numberOfLines={2}>
                  {(proximoPonto as Record<string, unknown>).apelido as string}
                </Text>
              </View>
              <Text style={styles.proximaEta}>~{etaParaProximoPonto} min</Text>
            </View>
            <View style={styles.divisorPainel} />
          </>
        )}

        {/* Distance & ETA to the bus */}
        {noOnibus ? null : (
        <View style={styles.infoRow}>
          <View
            style={styles.infoItem}
            accessible
            accessibilityLabel={
              distanciaMetros == null
                ? 'Distância até você: indisponível'
                : distanciaMetros >= 1000
                ? `Distância até você: ${(distanciaMetros / 1000).toFixed(1)} quilômetros`
                : `Distância até você: ${Math.round(distanciaMetros)} metros`
            }>
            <View style={styles.infoIconContainer}>
              <Icon name="straighten" size="md" color={colors.primary.main} />
            </View>
            <View>
              <Text style={styles.infoLabel}>Distância até você</Text>
              <Text style={styles.infoValue}>
                {distanciaMetros == null
                  ? '—'
                  : distanciaMetros >= 1000
                  ? `${(distanciaMetros / 1000).toFixed(1)} km`
                  : `${Math.round(distanciaMetros)} m`}
              </Text>
            </View>
          </View>

          <View style={styles.infoDivider} />

          <View
            style={styles.infoItem}
            accessible
            accessibilityLabel={
              etaParaOnibus == null
                ? 'Tempo estimado: indisponível'
                : `Tempo estimado até o ônibus: ${etaParaOnibus} minutos`
            }>
            <View style={styles.infoIconContainer}>
              <Icon name={IconNames.schedule} size="md" color={colors.primary.main} />
            </View>
            <View>
              <Text style={styles.infoLabel}>Tempo estimado</Text>
              <Text style={styles.infoValue}>
                {etaParaOnibus == null ? '—' : `${etaParaOnibus} min`}
              </Text>
            </View>
          </View>
        </View>
        )}
          </>
        )}
      </View>
      <DialogoConfirmacao {...dialogoProps} />
      <EscolhaPontoSheet {...presenca.folhaProps} />
    </TelaSegura>
  );
};

const styles = StyleSheet.create({
  semPresenca: { paddingVertical: spacing.sm, gap: spacing.md },
  semPresencaTexto: { ...textStyles.body, color: colors.text.primary, fontWeight: '700', textAlign: 'center' },
  semPresencaBotao: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, minHeight: 52, borderRadius: borderRadius.md, backgroundColor: colors.primary.main },
  semPresencaBotaoTexto: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  // flex para o celular, height para o navegador: no web o container pai é
  // display:block e o flex fica inerte, deixando a tela sem altura.
  container: { flex: 1, height: '100%', backgroundColor: colors.background.default },

  cabecalhoFlutuante: { zIndex: 100, elevation: 10 },
  header: {
    backgroundColor: colors.primary.dark,
    paddingHorizontal: spacing.base,
    paddingTop: spacing.base,
    paddingBottom: spacing.xl,
    borderBottomLeftRadius: borderRadius.xxl,
    borderBottomRightRadius: borderRadius.xxl,
    zIndex: 100,
    elevation: 10,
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
  headerTitle: { ...textStyles.h3, color: colors.primary.contrast },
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

  proximaParada: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  proximaIcone: {
    width: 40,
    height: 40,
    borderRadius: borderRadius.md,
    backgroundColor: colors.primary.lighter,
    justifyContent: 'center',
    alignItems: 'center',
  },
  // Sem flex aqui o nome longo empurra o tempo para fora da tela.
  proximaTextos: { flex: 1 },
  proximaRotulo: {
    ...textStyles.caption,
    color: colors.text.secondary,
    letterSpacing: 0.6,
    marginBottom: spacing.xxs,
  },
  proximaNome: { ...textStyles.body, color: colors.text.primary, fontWeight: '600' },
  proximaEta: { ...textStyles.h3, color: colors.primary.main },
  botaoDetalhes: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  divisorPainel: {
    height: 1,
    backgroundColor: colors.border.light,
    marginBottom: spacing.md,
  },

  mapaFundo: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.neutral[100],
  },
  mapLoading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.md,
  },
  mapLoadingText: { ...textStyles.body, color: colors.text.secondary },

  infoPanel: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    // O padding de baixo é maior de propósito: em telefone a barra de navegação
    // do sistema come uns pixels da borda, e sem folga o selo de status some.
    backgroundColor: colors.background.paper,
    padding: spacing.base,
    paddingBottom: spacing.xl,
    borderTopLeftRadius: borderRadius.xl,
    borderTopRightRadius: borderRadius.xl,
    ...shadows.lg,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  // Ícone ao lado do texto: o painel fica uns 45 px mais baixo e o mapa ganha esse espaço.
  infoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    flex: 1,
  },
  infoIconContainer: {
    width: 40,
    height: 40,
    borderRadius: borderRadius.md,
    backgroundColor: colors.primary.lighter,
    justifyContent: 'center',
    alignItems: 'center',
  },
  infoLabel: { ...textStyles.caption, color: colors.text.secondary, marginBottom: spacing.xxs },
  infoValue: { ...textStyles.h3, color: colors.primary.main },
  infoDivider: { width: 1, backgroundColor: colors.border.light, marginHorizontal: spacing.base },

  minhaPosicao: {
    position: 'absolute',
    right: spacing.base,
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.solid.blue,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 15,
    ...shadows.lg,
  },
  minhaPosicaoApagada: { opacity: 0.4 },
  // Mesmo desenho do botão de centralizar, branco quando apagado e azul quando aceso.
  botaoRedondo: {
    position: 'absolute',
    right: spacing.base,
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 15,
    ...shadows.lg,
  },
  botaoParadas: { backgroundColor: colors.background.paper },
  botaoParadasAceso: { backgroundColor: colors.solid.blue },
  pilulaMapa: {
    position: 'absolute',
    left: spacing.base,
    zIndex: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.background.paper,
    borderRadius: borderRadius.full,
    paddingHorizontal: spacing.md,
    minHeight: 40,
    ...shadows.md,
  },
  pilulaMapaTexto: { ...textStyles.caption, color: colors.solid.blue, fontWeight: '700' },
  alca: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    minHeight: 32,
    marginTop: -spacing.sm,
    marginBottom: spacing.xs,
  },
  alcaResumo: { ...textStyles.bodySmall, color: colors.text.primary, fontWeight: '700' },
  bolhaEstado: {
    position: 'absolute',
    left: spacing.base,
    zIndex: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.background.paper,
    borderRadius: borderRadius.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    ...shadows.md,
  },
  bolhaPonto: { width: 12, height: 12, borderRadius: 6 },
  bolhaTexto: { ...textStyles.caption, color: colors.text.secondary },
  emptyContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.base,
  },
  emptyText: { ...textStyles.body, color: colors.text.secondary },
});

export default LocalizacaoOnibus;
