/**
 * Demo: painel web de acompanhamento, pensado para monitor e empilhado em telas estreitas. Só
 * leitura. O servidor responde apenas à conta autorizada.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Image, ScrollView, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import Icon, { IconNames } from '../../components/Icon';
import { borderRadius, colors, shadows, spacing, textStyles } from '../../theme';
import { buscarPainel } from '../../services/painelService';
import type { PainelDados, PainelFiltro } from '../../services/painelService';
import { tempoRelativo } from '../../utils/tempoRelativo';
import { Opcoes, estilos } from './painel/comum';
import VisaoGeral from './painel/VisaoGeral';
import Tecnico from './painel/Tecnico';

const RELER_MS = 60_000;
// Com o ônibus rodando o mapa precisa andar.
const RELER_EM_VIAGEM_MS = 15_000;

// "+2 que ontem", "igual a ontem".
const contraOntem = (hoje: number, ontem: number) => {
  if (hoje === ontem) return 'igual a ontem';
  return `${hoje > ontem ? '+' : ''}${hoje - ontem} que ontem`;
};

const Indicador = ({ icone, cor, valor, sufixo, rotulo, progresso, variacao }: { icone: string; cor: string; valor: number; sufixo?: string; rotulo: string; progresso?: number; variacao?: string }) => (
  <View style={styles.indicador} accessible accessibilityLabel={`${rotulo}: ${valor} ${sufixo ?? ''}`}>
    <View style={[styles.indicadorIcone, { backgroundColor: cor }]}>
      <Icon name={icone} size="lg" color="#FFFFFF" style={undefined} />
    </View>
    <View style={estilos.flex}>
      <Text style={styles.indicadorRotulo}>{rotulo}</Text>
      <View style={styles.indicadorLinha}>
        <Text style={styles.indicadorValor}>{valor}</Text>
        {sufixo ? <Text style={styles.indicadorSufixo}>{sufixo}</Text> : null}
      </View>
      {variacao ? <Text style={estilos.detalhe}>{variacao}</Text> : null}
      {progresso !== undefined ? (
        <View style={styles.trilho}>
          <View style={[styles.barra, { width: `${progresso}%` }]} />
        </View>
      ) : null}
    </View>
  </View>
);

const PainelDemo = ({ navigation }: { navigation: { navigate: (tela: string) => void } }) => {
  const { width } = useWindowDimensions();
  const duasColunas = width >= 1024;
  const estreito = width < 640;
  const [dados, setDados] = useState<PainelDados | null>(null);
  const [erro, setErro] = useState<'restrito' | 'falha' | null>(null);
  const [aba, setAba] = useState<'geral' | 'tecnico'>('geral');
  const [filtro, setFiltro] = useState<PainelFiltro>({ dias: 1, plataforma: null, aluno: null });
  const [atualizando, setAtualizando] = useState(false);

  useEffect(() => {
    document.documentElement.classList.add('tela-cheia');
    return () => document.documentElement.classList.remove('tela-cheia');
  }, []);

  const carregar = useCallback(async () => {
    setAtualizando(true);
    try {
      setDados(await buscarPainel(filtro));
      setErro(null);
    } catch (e) {
      const codigo = (e as { statusCode?: number }).statusCode;
      setErro(codigo === 403 || codigo === 404 ? 'restrito' : 'falha');
    } finally {
      setAtualizando(false);
    }
  }, [filtro]);

  const emViagem = dados?.mapa?.status === 'EM_ANDAMENTO';
  useEffect(() => {
    carregar();
    const intervalo = setInterval(carregar, emViagem ? RELER_EM_VIAGEM_MS : RELER_MS);
    return () => clearInterval(intervalo);
  }, [carregar, emViagem]);

  const topo = (
    <View style={styles.topo}>
      <View style={[styles.largura, styles.topoLinha]}>
        <Image source={require('../../../assets/icone-app.png')} style={styles.logo} accessibilityLabel="BusKá" />
        <View style={estilos.flex}>
          <Text style={styles.marca}>
            <Text style={styles.marcaAmarela}>Bus</Text>Ká
          </Text>
          <Text style={styles.subtitulo}>
            Painel da demo{dados ? ` · atualizado ${tempoRelativo(dados.gerado_em)}` : ''}
          </Text>
        </View>
        <TouchableOpacity style={styles.botaoTopo} onPress={carregar} accessibilityRole="button" accessibilityLabel="Atualizar o painel">
          {atualizando ? <ActivityIndicator color="#FFFFFF" /> : <Icon name={IconNames.refresh} size="md" color="#FFFFFF" style={undefined} />}
        </TouchableOpacity>
        <TouchableOpacity style={styles.botaoTopo} onPress={() => navigation.navigate('DashboardGestor')} accessibilityRole="button" accessibilityLabel="Ir para o início">
          <Icon name={IconNames.home} size="md" color="#FFFFFF" style={undefined} />
        </TouchableOpacity>
      </View>
    </View>
  );

  if (!dados) {
    return (
      <View style={styles.tela}>
        {topo}
        {erro ? (
          <Text style={estilos.vazio}>
            {erro === 'restrito' ? 'Esta conta não tem acesso ao painel.' : 'Não foi possível carregar. Toque em atualizar.'}
          </Text>
        ) : (
          <ActivityIndicator color={colors.primary.main} style={styles.esperando} />
        )}
      </View>
    );
  }

  const aceitos = dados.convites.contagem.ACEITO ?? 0;
  const convidados = aceitos + dados.convites.aguardando.length;
  const alunoFiltrado = dados.alunos.find((a) => a.id === filtro.aluno);
  // Escolher um aluno leva à linha do tempo dele.
  const filtrarAluno = (id: string) => {
    setFiltro((atual) => ({ ...atual, aluno: id }));
    setAba('tecnico');
  };

  return (
    <ScrollView style={styles.tela} contentContainerStyle={styles.rolagem}>
      {topo}
      <View style={[styles.largura, styles.conteudo]}>
        <View style={styles.indicadores}>
          <Indicador icone={IconNames.send} cor={colors.solid.blue} rotulo="Convites aceitos" valor={aceitos} sufixo={`de ${convidados}`} progresso={convidados ? (aceitos / convidados) * 100 : 0} />
          <Indicador icone={IconNames.group} cor={colors.solid.teal} rotulo="Contas de aluno" valor={dados.alunos.length} variacao={dados.comparacao.contas_hoje ? `+${dados.comparacao.contas_hoje} hoje` : 'nenhuma nova hoje'} />
          <Indicador icone={IconNames.checkCircle} cor={colors.solid.green} rotulo="Usaram hoje" valor={dados.comparacao.usaram_hoje} variacao={contraOntem(dados.comparacao.usaram_hoje, dados.comparacao.usaram_ontem)} />
          <Indicador icone={IconNames.chat} cor={colors.solid.amber} rotulo="Relatos hoje" valor={dados.comparacao.relatos_hoje} variacao={contraOntem(dados.comparacao.relatos_hoje, dados.comparacao.relatos_ontem)} />
        </View>

        <View style={styles.filtros}>
          <Opcoes<'geral' | 'tecnico'> opcoes={[{ id: 'geral' as const, texto: 'Visão geral' }, { id: 'tecnico' as const, texto: 'Técnico' }]} valor={aba} aoEscolher={setAba} />
          <View style={styles.filtrosDireita}>
            <Icon name={IconNames.filter} size="md" color={colors.text.secondary} style={undefined} />
            <Opcoes
              opcoes={[{ id: 1, texto: 'Hoje' }, { id: 7, texto: '7 dias' }, { id: 0, texto: 'Tudo' }]}
              valor={filtro.dias}
              aoEscolher={(dias) => setFiltro((atual) => ({ ...atual, dias }))}
            />
            <Opcoes
              opcoes={[{ id: null, texto: 'Todos os aparelhos' }, { id: 'android', texto: 'Android' }, { id: 'web', texto: 'Navegador' }]}
              valor={filtro.plataforma}
              aoEscolher={(plataforma) => setFiltro((atual) => ({ ...atual, plataforma }))}
            />
            {alunoFiltrado ? (
              <TouchableOpacity
                style={styles.alunoFiltrado}
                onPress={() => setFiltro((atual) => ({ ...atual, aluno: null }))}
                accessibilityRole="button"
                accessibilityLabel={`Tirar o filtro de ${alunoFiltrado.nome}`}>
                <Text style={styles.alunoFiltradoTexto}>{alunoFiltrado.nome}</Text>
                <Icon name={IconNames.close} size="sm" color="#FFFFFF" style={undefined} />
              </TouchableOpacity>
            ) : null}
          </View>
        </View>

        {aba === 'geral' ? (
          <VisaoGeral dados={dados} duasColunas={duasColunas} estreito={estreito} aoFiltrarAluno={filtrarAluno} />
        ) : (
          <Tecnico tecnico={dados.tecnico} duasColunas={duasColunas} estreito={estreito} filtrandoAluno={!!filtro.aluno} />
        )}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: colors.background.default },
  rolagem: { paddingBottom: spacing.xxxl },
  largura: { width: '100%', maxWidth: 1200, alignSelf: 'center', paddingHorizontal: spacing.lg },
  topo: { backgroundColor: colors.primary.main, paddingTop: spacing.lg, paddingBottom: 64, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  topoLinha: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  logo: { width: 48, height: 48, borderRadius: 14, borderWidth: 2, borderColor: '#FFFFFF' },
  marca: { fontSize: 24, fontWeight: '800', color: '#FFFFFF' },
  marcaAmarela: { color: colors.accent.light },
  subtitulo: { ...textStyles.bodySmall, color: '#DBEAFE' },
  botaoTopo: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.2)' },
  esperando: { marginTop: spacing.xxl },
  conteudo: { marginTop: -40, gap: spacing.base },
  indicadores: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.base },
  indicador: { flexGrow: 1, flexBasis: 150, flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: colors.background.paper, borderRadius: borderRadius.lg, padding: spacing.base, ...shadows.md },
  indicadorIcone: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  indicadorRotulo: { ...textStyles.bodySmall, color: colors.text.secondary, fontWeight: '600' },
  indicadorLinha: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  indicadorValor: { fontSize: 32, lineHeight: 38, fontWeight: '800', color: colors.text.primary },
  indicadorSufixo: { ...textStyles.body, color: colors.text.secondary },
  trilho: { height: 6, borderRadius: 3, backgroundColor: colors.neutral[200], overflow: 'hidden', marginTop: 4 },
  barra: { height: 6, borderRadius: 3, backgroundColor: colors.success.main },
  filtros: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  filtrosDireita: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  alunoFiltrado: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: spacing.md, borderRadius: 999, backgroundColor: colors.primary.main },
  alunoFiltradoTexto: { ...textStyles.bodySmall, color: '#FFFFFF', fontWeight: '700' },
});

export default PainelDemo;
