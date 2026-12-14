/**
 * Demo: acompanhamento de quem está usando o app: convites, viagens do dia, alunos, relatos e
 * falhas. Só leitura. O servidor responde apenas à conta autorizada; para as outras a tela avisa.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import TelaSegura from '../../components/TelaSegura';
import SubHeader from '../../components/SubHeader';
import Icon, { IconNames } from '../../components/Icon';
import EmptyState from '../../components/EmptyState';
import { withFabSpace } from '../../config/feedback';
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

const Numero = ({ icone, cor, valor, rotulo }: { icone: string; cor: string; valor: number; rotulo: string }) => (
  <View style={styles.numero} accessible accessibilityLabel={`${valor} ${rotulo}`}>
    <View style={[styles.numeroIcone, { backgroundColor: cor }]}>
      <Icon name={icone} size="md" color="#FFFFFF" style={undefined} />
    </View>
    <Text style={styles.numeroValor}>{valor}</Text>
    <Text style={styles.numeroRotulo}>{rotulo}</Text>
  </View>
);

const Medida = ({ icone, valor, rotulo }: { icone: string; valor: number; rotulo: string }) => (
  <View style={styles.medida} accessible accessibilityLabel={`${valor} ${rotulo}`}>
    <View style={styles.medidaTopo}>
      <Icon name={icone} size="sm" color={valor > 0 ? colors.primary.main : colors.neutral[400]} style={undefined} />
      <Text style={[styles.medidaValor, valor === 0 && styles.apagado]}>{valor}</Text>
    </View>
    <Text style={styles.medidaRotulo}>{rotulo}</Text>
  </View>
);

const Vazio = ({ texto }: { texto: string }) => <Text style={styles.vazio}>{texto}</Text>;

const PainelDemo = ({ navigation }: { navigation: { goBack: () => void } }) => {
  const [dados, setDados] = useState<PainelDados | null>(null);
  const [erro, setErro] = useState<'restrito' | 'falha' | null>(null);
  const [aba, setAba] = useState<'viagens' | 'alunos' | 'relatos' | 'falhas'>('viagens');
  const [mostrarAguardando, setMostrarAguardando] = useState(false);
  const [atualizando, setAtualizando] = useState(false);
  const emFoco = useIsFocused();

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
    if (!emFoco) return;
    carregar();
    const intervalo = setInterval(carregar, RELER_MS);
    return () => clearInterval(intervalo);
  }, [emFoco, carregar]);

  const atualizar = async () => {
    setAtualizando(true);
    await carregar();
    setAtualizando(false);
  };

  const cabecalho = (
    <SubHeader
      titulo="Painel da demo"
      subtitulo={dados ? `Atualizado ${tempoRelativo(dados.gerado_em)}` : ''}
      onBack={() => navigation.goBack()}
      voltarDesabilitado={false}
      direita={
        <TouchableOpacity style={styles.atualizar} onPress={atualizar} accessibilityRole="button" accessibilityLabel="Atualizar o painel">
          {atualizando ? <ActivityIndicator color="#FFFFFF" /> : <Icon name={IconNames.refresh} size="md" color="#FFFFFF" style={undefined} />}
        </TouchableOpacity>
      }>
      {null}
    </SubHeader>
  );

  if (!dados) {
    return (
      <TelaSegura style={styles.tela}>
        {cabecalho}
        {erro ? (
          <EmptyState
            icon={erro === 'restrito' ? IconNames.lock : IconNames.warning}
            title={erro === 'restrito' ? 'Acesso restrito' : 'Não foi possível carregar'}
            description={erro === 'restrito' ? 'Esta conta não tem acesso ao painel.' : 'Toque em atualizar para tentar de novo.'}
            actionLabel={undefined}
            onAction={undefined}
          />
        ) : (
          <ActivityIndicator color={colors.primary.main} style={styles.esperando} />
        )}
      </TelaSegura>
    );
  }

  const aceitos = dados.convites.contagem.ACEITO ?? 0;
  const aguardando = dados.convites.aguardando.length;
  const convidados = aceitos + aguardando;
  const usaramHoje = dados.alunos.filter((a) => ehHoje(a.ultimo_uso)).length;
  const abas = [
    { id: 'viagens' as const, texto: 'Viagens' },
    { id: 'alunos' as const, texto: 'Alunos' },
    { id: 'relatos' as const, texto: 'Relatos' },
    { id: 'falhas' as const, texto: 'Falhas' },
  ];
  // Quem usou por último primeiro; quem nunca entrou no fim.
  const alunos = dados.alunos.slice().sort((a, b) => (b.ultimo_uso ?? '').localeCompare(a.ultimo_uso ?? ''));

  return (
    <TelaSegura style={styles.tela}>
      {cabecalho}
      <ScrollView
        contentContainerStyle={withFabSpace()}
        refreshControl={<RefreshControl refreshing={atualizando} onRefresh={atualizar} />}>
        <View style={styles.conteudo}>
          <View style={styles.cartao}>
            <Text style={styles.rotulo}>Convites aceitos</Text>
            <View style={styles.adesao}>
              <Text style={styles.adesaoValor}>{aceitos}</Text>
              <Text style={styles.adesaoTotal}>de {convidados}</Text>
            </View>
            <View style={styles.trilho}>
              <View style={[styles.barra, { width: `${convidados ? (aceitos / convidados) * 100 : 0}%` }]} />
            </View>
          </View>

          <View style={styles.numeros}>
            <Numero icone={IconNames.group} cor={colors.solid.blue} valor={dados.alunos.length} rotulo="contas" />
            <Numero icone={IconNames.checkCircle} cor={colors.solid.green} valor={usaramHoje} rotulo="usaram hoje" />
            <Numero icone={IconNames.chat} cor={colors.solid.amber} valor={dados.relatos.length} rotulo="relatos" />
          </View>

          <View style={styles.abas} accessibilityRole="tablist">
            {abas.map((item) => (
              <TouchableOpacity
                key={item.id}
                style={[styles.aba, aba === item.id && styles.abaLigada]}
                onPress={() => setAba(item.id)}
                accessibilityRole="tab"
                accessibilityState={{ selected: aba === item.id }}>
                <Text style={[styles.abaTexto, aba === item.id && styles.abaTextoLigado]}>{item.texto}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {aba === 'viagens' && dados.viagens.length === 0 ? <Vazio texto="Nenhuma viagem hoje." /> : null}
          {aba === 'viagens'
            ? dados.viagens.map((v) => {
                const situacao = SITUACOES[v.status] ?? { texto: v.status, tom: 'cinza' as Tom };
                return (
                  <View key={`${v.horario}-${v.rota}`} style={styles.cartao}>
                    <View style={styles.linha}>
                      <Text style={styles.hora}>{v.horario}</Text>
                      <Text style={styles.titulo} numberOfLines={2}>{v.rota}</Text>
                      <Selo texto={situacao.texto} tom={situacao.tom} />
                    </View>
                    <View style={styles.medidas}>
                      <Medida icone={IconNames.checkCircle} valor={v.confirmados} rotulo="confirmados" />
                      <Medida icone={IconNames.location} valor={v.compartilharam} rotulo="compartilharam" />
                      <Medida icone={IconNames.visibility} valor={v.viram_mapa} rotulo="viram o mapa" />
                    </View>
                    {v.ultima_posicao ? <Text style={styles.detalhe}>Última posição {tempoRelativo(v.ultima_posicao)}</Text> : null}
                  </View>
                );
              })
            : null}

          {aba === 'alunos' ? (
            <>
              {alunos.length === 0 ? <Vazio texto="Ninguém criou conta ainda." /> : null}
              {alunos.map((a) => (
                <View key={`${a.nome}-${a.desde}`} style={[styles.cartao, styles.linha]}>
                  <View style={[styles.avatar, ehHoje(a.ultimo_uso) && styles.avatarHoje]}>
                    <Text style={[styles.avatarTexto, ehHoje(a.ultimo_uso) && styles.avatarTextoHoje]}>{iniciais(a.nome)}</Text>
                  </View>
                  <View style={styles.meio}>
                    <Text style={styles.nome} numberOfLines={1}>{a.nome}</Text>
                    <Text style={styles.detalhe}>
                      {a.ultimo_uso ? `Usou ${tempoRelativo(a.ultimo_uso)}` : 'Nunca entrou'}
                    </Text>
                  </View>
                  {a.plataforma ? <Selo texto={ONDE[a.plataforma] ?? a.plataforma} tom="cinza" /> : null}
                </View>
              ))}
              <TouchableOpacity
                style={styles.expandir}
                onPress={() => setMostrarAguardando((v) => !v)}
                accessibilityRole="button"
                accessibilityState={{ expanded: mostrarAguardando }}>
                <Text style={styles.expandirTexto}>Ainda não aceitaram ({aguardando})</Text>
                <Icon name={mostrarAguardando ? IconNames.expandLess : IconNames.expandMore} size="md" color={colors.primary.main} style={undefined} />
              </TouchableOpacity>
              {mostrarAguardando ? (
                <View style={styles.cartao}>
                  {dados.convites.aguardando.map((c) => (
                    <View key={`${c.nome}-${c.enviado_em}`} style={styles.pendente}>
                      <Text style={styles.pendenteNome} numberOfLines={1}>{c.nome}</Text>
                      <Text style={styles.detalhe}>{tempoRelativo(c.enviado_em)}</Text>
                    </View>
                  ))}
                </View>
              ) : null}
            </>
          ) : null}

          {aba === 'relatos' && dados.relatos.length === 0 ? <Vazio texto="Nenhum relato até agora." /> : null}
          {aba === 'relatos'
            ? dados.relatos.map((r) => {
                const tipo = TIPOS_DE_RELATO[r.tipo] ?? { texto: r.tipo, tom: 'cinza' as Tom };
                return (
                  <View key={`${r.quando}-${r.quem}`} style={styles.cartao}>
                    <View style={styles.linha}>
                      <Selo texto={tipo.texto} tom={tipo.tom} />
                      <Text style={[styles.detalhe, styles.direita]}>{tempoRelativo(r.quando)}</Text>
                    </View>
                    <Text style={styles.mensagem}>{r.mensagem}</Text>
                    <Text style={styles.detalhe}>{[r.quem, r.tela].filter(Boolean).join(' · ')}</Text>
                  </View>
                );
              })
            : null}

          {aba === 'falhas' && dados.falhas.length === 0 ? <Vazio texto="Nenhuma chamada falhou nas últimas 24 h." /> : null}
          {aba === 'falhas'
            ? dados.falhas.map((f) => (
                <View key={`${f.quem}-${f.chamada}`} style={[styles.cartao, styles.linha]}>
                  <View style={styles.meio}>
                    <Text style={styles.nome} numberOfLines={1}>{f.quem}</Text>
                    <Text style={styles.detalhe} numberOfLines={1}>{f.chamada}</Text>
                    <Text style={styles.detalhe}>{tempoRelativo(f.ultima)}</Text>
                  </View>
                  <Selo texto={`${f.vezes}x`} tom="vermelho" />
                </View>
              ))
            : null}
        </View>
      </ScrollView>
    </TelaSegura>
  );
};

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: colors.background.default },
  atualizar: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.2)' },
  esperando: { marginTop: spacing.xxl },
  conteudo: { padding: spacing.base, width: '100%', maxWidth: 640, alignSelf: 'center', gap: spacing.md },
  cartao: { backgroundColor: colors.background.paper, borderRadius: borderRadius.lg, padding: spacing.base, gap: spacing.sm, ...shadows.sm },
  rotulo: { ...textStyles.bodySmall, color: colors.text.secondary, fontWeight: '700' },
  adesao: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  adesaoValor: { fontSize: 40, lineHeight: 46, fontWeight: '800', color: colors.primary.main },
  adesaoTotal: { ...textStyles.h4, color: colors.text.secondary },
  trilho: { height: 10, borderRadius: 5, backgroundColor: colors.neutral[200], overflow: 'hidden' },
  barra: { height: 10, borderRadius: 5, backgroundColor: colors.success.main },
  numeros: { flexDirection: 'row', gap: spacing.md },
  numero: { flex: 1, alignItems: 'center', backgroundColor: colors.background.paper, borderRadius: borderRadius.lg, paddingVertical: spacing.md, ...shadows.sm },
  numeroIcone: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  numeroValor: { ...textStyles.h2, color: colors.text.primary, marginTop: spacing.xs },
  numeroRotulo: { ...textStyles.caption, color: colors.text.secondary },
  abas: { flexDirection: 'row', backgroundColor: colors.neutral[200], borderRadius: 999, padding: 4 },
  aba: { flex: 1, minHeight: 40, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  abaLigada: { backgroundColor: colors.background.paper, ...shadows.sm },
  abaTexto: { ...textStyles.bodySmall, color: colors.text.secondary, fontWeight: '700' },
  abaTextoLigado: { color: colors.primary.main },
  linha: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  hora: { ...textStyles.h3, color: colors.primary.main, fontWeight: '800' },
  titulo: { ...textStyles.body, color: colors.text.primary, fontWeight: '700', flex: 1 },
  medidas: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: colors.border.light, paddingTop: spacing.sm },
  medida: { flex: 1, alignItems: 'center' },
  medidaTopo: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  medidaValor: { ...textStyles.h4, color: colors.text.primary },
  medidaRotulo: { ...textStyles.caption, color: colors.text.secondary },
  apagado: { color: colors.neutral[400] },
  detalhe: { ...textStyles.caption, color: colors.text.secondary },
  direita: { flex: 1, textAlign: 'right' },
  mensagem: { ...textStyles.body, color: colors.text.primary },
  avatar: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.neutral[100] },
  avatarHoje: { backgroundColor: colors.success.light },
  avatarTexto: { fontSize: 14, fontWeight: '800', color: colors.text.secondary },
  avatarTextoHoje: { color: colors.success.dark },
  meio: { flex: 1 },
  nome: { ...textStyles.body, color: colors.text.primary, fontWeight: '700' },
  selo: { paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: 999 },
  seloTexto: { ...textStyles.caption, fontWeight: '700' },
  expandir: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, minHeight: 44 },
  expandirTexto: { ...textStyles.body, color: colors.primary.main, fontWeight: '700' },
  pendente: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md, paddingVertical: spacing.xs },
  pendenteNome: { ...textStyles.bodySmall, color: colors.text.primary, flex: 1 },
  vazio: { ...textStyles.body, color: colors.text.secondary, textAlign: 'center', paddingVertical: spacing.lg },
});

export default PainelDemo;
