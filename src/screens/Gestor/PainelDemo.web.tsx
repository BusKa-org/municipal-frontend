/**
 * Demo: painel web de acompanhamento (quem entrou, viagens do dia, relatos e falhas), pensado para
 * monitor e empilhado em telas estreitas. Só leitura. O servidor responde apenas à conta autorizada.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Image, ScrollView, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import Icon, { IconNames } from '../../components/Icon';
import { borderRadius, colors, shadows, spacing, textStyles } from '../../theme';
import { buscarPainel } from '../../services/painelService';
import type { PainelDados } from '../../services/painelService';
import { ehHoje, tempoRelativo } from '../../utils/tempoRelativo';
import { iniciais } from '../../utils/saudacao';

const RELER_MS = 60_000;

const TONS = {
  verde: { fundo: colors.success.light, texto: colors.success.dark },
  azul: { fundo: colors.primary.lighter, texto: colors.primary.dark },
  cinza: { fundo: colors.neutral[100], texto: colors.text.secondary },
  vermelho: { fundo: colors.error.light, texto: colors.error.dark },
  amarelo: { fundo: colors.warning.light, texto: '#92400E' },
};
type Tom = keyof typeof TONS;

const SITUACOES: Record<string, { texto: string; tom: Tom }> = {
  AGENDADA: { texto: 'Agendada', tom: 'cinza' },
  EM_ANDAMENTO: { texto: 'Em andamento', tom: 'azul' },
  FINALIZADA: { texto: 'Finalizada', tom: 'verde' },
  CANCELADA: { texto: 'Cancelada', tom: 'vermelho' },
};
const TIPOS_DE_RELATO: Record<string, { texto: string; tom: Tom }> = {
  BUG: { texto: 'Problema', tom: 'vermelho' },
  SUGESTAO: { texto: 'Sugestão', tom: 'azul' },
  DUVIDA: { texto: 'Dúvida', tom: 'amarelo' },
};
const ONDE: Record<string, string> = { android: 'Android', web: 'Navegador', ios: 'iPhone' };

const Selo = ({ texto, tom }: { texto: string; tom: Tom }) => (
  <View style={[styles.selo, { backgroundColor: TONS[tom].fundo }]}>
    <Text style={[styles.seloTexto, { color: TONS[tom].texto }]}>{texto}</Text>
  </View>
);

const Cartao = ({ titulo, direita, estilo, children }: { titulo: string; direita?: React.ReactNode; estilo?: object; children: React.ReactNode }) => (
  <View style={[styles.cartao, estilo]}>
    <View style={styles.cartaoTopo}>
      <Text style={styles.cartaoTitulo} accessibilityRole="header">{titulo}</Text>
      {direita}
    </View>
    {children}
  </View>
);

const Indicador = ({ icone, cor, valor, sufixo, rotulo, progresso }: { icone: string; cor: string; valor: number; sufixo?: string; rotulo: string; progresso?: number }) => (
  <View style={styles.indicador} accessible accessibilityLabel={`${rotulo}: ${valor} ${sufixo ?? ''}`}>
    <View style={[styles.indicadorIcone, { backgroundColor: cor }]}>
      <Icon name={icone} size="lg" color="#FFFFFF" style={undefined} />
    </View>
    <View style={styles.flex}>
      <Text style={styles.indicadorRotulo}>{rotulo}</Text>
      <View style={styles.indicadorLinha}>
        <Text style={styles.indicadorValor}>{valor}</Text>
        {sufixo ? <Text style={styles.indicadorSufixo}>{sufixo}</Text> : null}
      </View>
      {progresso !== undefined ? (
        <View style={styles.trilho}>
          <View style={[styles.barra, { width: `${progresso}%` }]} />
        </View>
      ) : null}
    </View>
  </View>
);

type Coluna<T> = { titulo: string; largura: number; alinhar?: 'center'; celula: (linha: T) => React.ReactNode };

// Tabela em flex: a largura de cada coluna é a proporção dela na linha.
function Tabela<T>({ colunas, linhas, chave, vazio }: { colunas: Coluna<T>[]; linhas: T[]; chave: (linha: T) => string; vazio: string }) {
  if (linhas.length === 0) return <Text style={styles.vazio}>{vazio}</Text>;
  const celula = (coluna: Coluna<T>) => [{ flex: coluna.largura, minWidth: 0 }, coluna.alinhar === 'center' && styles.centro];
  return (
    <View accessibilityRole={'table' as never}>
      <View style={[styles.linha, styles.linhaTitulos]}>
        {colunas.map((c) => (
          <Text key={c.titulo} style={[styles.coluna, celula(c)]}>{c.titulo}</Text>
        ))}
      </View>
      {linhas.map((linha) => (
        <View key={chave(linha)} style={styles.linha}>
          {colunas.map((c) => (
            <View key={c.titulo} style={celula(c)}>{c.celula(linha)}</View>
          ))}
        </View>
      ))}
    </View>
  );
}

const Celula = ({ children, forte, apagado }: { children: React.ReactNode; forte?: boolean; apagado?: boolean }) => (
  <Text style={[styles.celula, forte && styles.forte, apagado && styles.apagado]} numberOfLines={1}>{children}</Text>
);

const PainelDemo = ({ navigation }: { navigation: { navigate: (tela: string) => void } }) => {
  const { width } = useWindowDimensions();
  const duasColunas = width >= 1024;
  const estreito = width < 640;
  const [dados, setDados] = useState<PainelDados | null>(null);
  const [erro, setErro] = useState<'restrito' | 'falha' | null>(null);
  const [lista, setLista] = useState<'app' | 'aguardando'>('app');
  const [atualizando, setAtualizando] = useState(false);

  useEffect(() => {
    document.documentElement.classList.add('tela-cheia');
    return () => document.documentElement.classList.remove('tela-cheia');
  }, []);

  const carregar = useCallback(async () => {
    try {
      setDados(await buscarPainel());
      setErro(null);
    } catch (e) {
      const codigo = (e as { statusCode?: number }).statusCode;
      setErro(codigo === 403 || codigo === 404 ? 'restrito' : 'falha');
    }
  }, []);

  useEffect(() => {
    carregar();
    const intervalo = setInterval(carregar, RELER_MS);
    return () => clearInterval(intervalo);
  }, [carregar]);

  const atualizar = async () => {
    setAtualizando(true);
    await carregar();
    setAtualizando(false);
  };

  const topo = (
    <View style={styles.topo}>
      <View style={[styles.largura, styles.topoLinha]}>
        <Image source={require('../../../assets/icone-app.png')} style={styles.logo} accessibilityLabel="BusKá" />
        <View style={styles.flex}>
          <Text style={styles.marca}>
            <Text style={styles.marcaAmarela}>Bus</Text>Ká
          </Text>
          <Text style={styles.subtitulo}>
            Painel da demo{dados ? ` · atualizado ${tempoRelativo(dados.gerado_em)}` : ''}
          </Text>
        </View>
        <TouchableOpacity style={styles.botaoTopo} onPress={atualizar} accessibilityRole="button" accessibilityLabel="Atualizar o painel">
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
          <Text style={styles.vazio}>
            {erro === 'restrito' ? 'Esta conta não tem acesso ao painel.' : 'Não foi possível carregar. Toque em atualizar.'}
          </Text>
        ) : (
          <ActivityIndicator color={colors.primary.main} style={styles.esperando} />
        )}
      </View>
    );
  }

  const aceitos = dados.convites.contagem.ACEITO ?? 0;
  const aguardando = dados.convites.aguardando;
  const convidados = aceitos + aguardando.length;
  const usaramHoje = dados.alunos.filter((a) => ehHoje(a.ultimo_uso)).length;
  // Quem usou por último primeiro; quem nunca entrou no fim.
  const alunos = dados.alunos.slice().sort((a, b) => (b.ultimo_uso ?? '').localeCompare(a.ultimo_uso ?? ''));

  const nomeDoAluno = (nome: string, hoje: boolean) => (
    <View style={styles.pessoa}>
      <View style={[styles.avatar, hoje && styles.avatarHoje]}>
        <Text style={[styles.avatarTexto, hoje && styles.avatarTextoHoje]}>{iniciais(nome)}</Text>
      </View>
      <Text style={[styles.celula, styles.forte, styles.flex]} numberOfLines={1}>{nome}</Text>
    </View>
  );

  const colunasDeAlunos: Coluna<PainelDados['alunos'][number]>[] = [
    { titulo: 'Aluno', largura: 3, celula: (a) => nomeDoAluno(a.nome, ehHoje(a.ultimo_uso)) },
    { titulo: 'Último uso', largura: 1.6, celula: (a) => <Celula apagado={!a.ultimo_uso}>{a.ultimo_uso ? tempoRelativo(a.ultimo_uso) : 'Nunca entrou'}</Celula> },
  ];
  const colunasDeViagens: Coluna<PainelDados['viagens'][number]>[] = [
    { titulo: 'Saída', largura: estreito ? 1.3 : 0.8, celula: (v) => <Text style={styles.hora} numberOfLines={1}>{v.horario}</Text> },
    { titulo: 'Rota', largura: 2.2, celula: (v) => <Celula forte>{v.rota}</Celula> },
  ];
  if (!estreito) {
    colunasDeAlunos.push(
      { titulo: 'Onde', largura: 1, celula: (a) => (a.plataforma ? <Selo texto={ONDE[a.plataforma] ?? a.plataforma} tom="cinza" /> : null) },
      { titulo: 'Conta criada', largura: 1.4, celula: (a) => <Celula apagado>{tempoRelativo(a.desde)}</Celula> },
    );
    colunasDeViagens.push({
      titulo: 'Situação',
      largura: 1.4,
      celula: (v) => <Selo texto={SITUACOES[v.status]?.texto ?? v.status} tom={SITUACOES[v.status]?.tom ?? 'cinza'} />,
    });
  }
  colunasDeViagens.push(
    { titulo: estreito ? 'Conf.' : 'Confirmados', largura: 1, alinhar: 'center', celula: (v) => <Celula apagado={v.confirmados === 0}>{v.confirmados}</Celula> },
    { titulo: estreito ? 'Comp.' : 'Compartilharam', largura: 1.2, alinhar: 'center', celula: (v) => <Celula apagado={v.compartilharam === 0}>{v.compartilharam}</Celula> },
    { titulo: estreito ? 'Mapa' : 'Viram o mapa', largura: 1.1, alinhar: 'center', celula: (v) => <Celula apagado={v.viram_mapa === 0}>{v.viram_mapa}</Celula> },
  );

  const abaDaLista = (id: 'app' | 'aguardando', texto: string) => (
    <TouchableOpacity
      style={[styles.aba, lista === id && styles.abaLigada]}
      onPress={() => setLista(id)}
      accessibilityRole="tab"
      accessibilityState={{ selected: lista === id }}>
      <Text style={[styles.abaTexto, lista === id && styles.abaTextoLigado]}>{texto}</Text>
    </TouchableOpacity>
  );

  return (
    <ScrollView style={styles.tela} contentContainerStyle={styles.rolagem}>
      {topo}
      <View style={[styles.largura, styles.conteudo]}>
        <View style={styles.indicadores}>
          <Indicador icone={IconNames.send} cor={colors.solid.blue} rotulo="Convites aceitos" valor={aceitos} sufixo={`de ${convidados}`} progresso={convidados ? (aceitos / convidados) * 100 : 0} />
          <Indicador icone={IconNames.group} cor={colors.solid.teal} rotulo="Contas de aluno" valor={dados.alunos.length} />
          <Indicador icone={IconNames.checkCircle} cor={colors.solid.green} rotulo="Usaram hoje" valor={usaramHoje} />
          <Indicador icone={IconNames.chat} cor={colors.solid.amber} rotulo="Relatos" valor={dados.relatos.length} />
        </View>

        <View style={[styles.colunas, !duasColunas && styles.empilhado]}>
          <View style={duasColunas ? styles.principal : styles.cheia}>
            <Cartao titulo="Viagens de hoje">
              <Tabela colunas={colunasDeViagens} linhas={dados.viagens} chave={(v) => `${v.horario}-${v.rota}`} vazio="Nenhuma viagem hoje." />
            </Cartao>
            <Cartao
              titulo="Alunos"
              direita={
                <View style={styles.abas} accessibilityRole="tablist">
                  {abaDaLista('app', `No app (${alunos.length})`)}
                  {abaDaLista('aguardando', `Aguardando (${aguardando.length})`)}
                </View>
              }>
              <ScrollView style={styles.listaLonga} nestedScrollEnabled>
                {lista === 'app' ? (
                  <Tabela colunas={colunasDeAlunos} linhas={alunos} chave={(a) => `${a.nome}-${a.desde}`} vazio="Ninguém criou conta ainda." />
                ) : (
                  <Tabela
                    colunas={[
                      { titulo: 'Convidado', largura: 3, celula: (c: PainelDados['convites']['aguardando'][number]) => nomeDoAluno(c.nome, false) },
                      { titulo: 'Enviado', largura: 1.6, celula: (c: PainelDados['convites']['aguardando'][number]) => <Celula apagado>{tempoRelativo(c.enviado_em)}</Celula> },
                    ]}
                    linhas={aguardando}
                    chave={(c) => `${c.nome}-${c.enviado_em}`}
                    vazio="Todos aceitaram."
                  />
                )}
              </ScrollView>
            </Cartao>
          </View>

          <View style={duasColunas ? styles.lateral : styles.cheia}>
            <Cartao titulo="Relatos">
              <ScrollView style={styles.listaLonga} nestedScrollEnabled>
                {dados.relatos.length === 0 ? <Text style={styles.vazio}>Nenhum relato até agora.</Text> : null}
                {dados.relatos.map((r) => (
                  <View key={`${r.quando}-${r.quem}`} style={styles.item}>
                    <View style={styles.itemTopo}>
                      <Selo texto={TIPOS_DE_RELATO[r.tipo]?.texto ?? r.tipo} tom={TIPOS_DE_RELATO[r.tipo]?.tom ?? 'cinza'} />
                      <Text style={styles.detalhe}>{tempoRelativo(r.quando)}</Text>
                    </View>
                    <Text style={styles.mensagem}>{r.mensagem}</Text>
                    <Text style={styles.detalhe}>{[r.quem, r.tela].filter(Boolean).join(' · ')}</Text>
                  </View>
                ))}
              </ScrollView>
            </Cartao>
            <Cartao titulo="Falhas nas últimas 24 h">
              <ScrollView style={styles.listaCurta} nestedScrollEnabled>
                {dados.falhas.length === 0 ? <Text style={styles.vazio}>Nenhuma chamada falhou.</Text> : null}
                {dados.falhas.map((f) => (
                  <View key={`${f.quem}-${f.chamada}`} style={[styles.item, styles.itemTopo]}>
                    <View style={styles.flex}>
                      <Text style={[styles.celula, styles.forte]} numberOfLines={1}>{f.quem}</Text>
                      <Text style={styles.detalhe} numberOfLines={1}>{f.chamada} · {tempoRelativo(f.ultima)}</Text>
                    </View>
                    <Selo texto={`${f.vezes}x`} tom="vermelho" />
                  </View>
                ))}
              </ScrollView>
            </Cartao>
          </View>
        </View>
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
  colunas: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.base },
  empilhado: { flexDirection: 'column', alignItems: 'stretch' },
  principal: { flex: 1.9, minWidth: 0, gap: spacing.base },
  lateral: { flex: 1, minWidth: 0, gap: spacing.base },
  cheia: { width: '100%', gap: spacing.base },
  cartao: { backgroundColor: colors.background.paper, borderRadius: borderRadius.lg, padding: spacing.lg, gap: spacing.md, ...shadows.sm },
  cartaoTopo: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  cartaoTitulo: { ...textStyles.h4, color: colors.text.primary },
  linha: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 52, borderBottomWidth: 1, borderBottomColor: colors.border.light },
  linhaTitulos: { minHeight: 32 },
  coluna: { ...textStyles.caption, color: colors.text.secondary, fontWeight: '700' },
  centro: { alignItems: 'center', textAlign: 'center' },
  celula: { ...textStyles.bodySmall, color: colors.text.primary },
  forte: { fontWeight: '700' },
  apagado: { color: colors.text.secondary },
  hora: { ...textStyles.body, color: colors.primary.main, fontWeight: '800' },
  pessoa: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1, minWidth: 0 },
  avatar: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.neutral[100] },
  avatarHoje: { backgroundColor: colors.success.light },
  avatarTexto: { fontSize: 12, fontWeight: '800', color: colors.text.secondary },
  avatarTextoHoje: { color: colors.success.dark },
  abas: { flexDirection: 'row', backgroundColor: colors.neutral[100], borderRadius: 999, padding: 4 },
  aba: { minHeight: 36, paddingHorizontal: spacing.md, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  abaLigada: { backgroundColor: colors.background.paper, ...shadows.sm },
  abaTexto: { ...textStyles.bodySmall, color: colors.text.secondary, fontWeight: '700' },
  abaTextoLigado: { color: colors.primary.main },
  listaLonga: { maxHeight: 520 },
  listaCurta: { maxHeight: 260 },
  item: { paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border.light, gap: 4 },
  itemTopo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  mensagem: { ...textStyles.bodySmall, color: colors.text.primary },
  selo: { alignSelf: 'flex-start', paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: 999 },
  seloTexto: { ...textStyles.caption, fontWeight: '700' },
  detalhe: { ...textStyles.caption, color: colors.text.secondary },
  vazio: { ...textStyles.body, color: colors.text.secondary, textAlign: 'center', paddingVertical: spacing.lg },
});

export default PainelDemo;
