/** Aba "Técnico": o que a telemetria guarda, somado pelo servidor conforme os filtros do topo. */
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, spacing, textStyles } from '../../../theme';
import type { PainelTecnico } from '../../../services/painelService';
import { tempoRelativo } from '../../../utils/tempoRelativo';
import { Cartao, Celula, Coluna, ONDE, Opcoes, Selo, Tabela, Tom, estilos } from './comum';

// Mesma grade que o app usa para anotar o toque: 6 colunas por 10 linhas sobre a tela.
const COLUNAS_DE_TOQUE = 6;
const LINHAS_DE_TOQUE = 10;
const TIPOS: Record<string, Tom> = { api: 'azul', tela: 'cinza', acao: 'verde', toque: 'amarelo', erro: 'vermelho', sessao: 'cinza' };

type Chamada = PainelTecnico['api'][number];
const ORDENS = {
  erros: (a: Chamada, b: Chamada) => b.erros - a.erros || b.vezes - a.vezes,
  lentas: (a: Chamada, b: Chamada) => b.medio_ms - a.medio_ms,
  usadas: (a: Chamada, b: Chamada) => b.vezes - a.vezes,
};

const Barras = ({ valores }: { valores: number[] }) => {
  const maior = Math.max(1, ...valores);
  return (
    <View style={local.barras}>
      {valores.map((valor, hora) => (
        <View key={hora} style={local.barraCaixa} accessible accessibilityLabel={`${hora} horas: ${valor} eventos`}>
          <View style={[local.barra, { height: `${(valor / maior) * 100}%` }]} />
          <Text style={local.hora}>{hora % 3 === 0 ? `${hora}h` : ' '}</Text>
        </View>
      ))}
    </View>
  );
};

const MapaDeToques = ({ toques }: { toques: PainelTecnico['toques'] }) => {
  const telas = Object.keys(toques);
  const total = (tela: string) => Object.values(toques[tela]).reduce((soma, n) => soma + n, 0);
  telas.sort((a, b) => total(b) - total(a));
  const [escolhida, setEscolhida] = useState<string | null>(null);
  const tela = escolhida && toques[escolhida] ? escolhida : telas[0];
  if (!tela) return <Text style={estilos.vazio}>Nenhum toque registrado.</Text>;
  const celulas = toques[tela];
  const maior = Math.max(1, ...Object.values(celulas));
  const linhas: React.ReactElement[] = [];
  for (let linha = 0; linha < LINHAS_DE_TOQUE; linha += 1) {
    const caixas: React.ReactElement[] = [];
    for (let coluna = 0; coluna < COLUNAS_DE_TOQUE; coluna += 1) {
      const vezes = celulas[`c${coluna}r${linha}`] ?? 0;
      caixas.push(
        <View key={coluna} style={local.celulaDeToque}>
          <View style={[StyleSheet.absoluteFillObject, { backgroundColor: colors.primary.main, opacity: vezes ? 0.15 + (vezes / maior) * 0.85 : 0 }]} />
          {vezes ? <Text style={[local.toqueNumero, vezes / maior > 0.4 && local.toqueClaro]}>{vezes}</Text> : null}
        </View>,
      );
    }
    linhas.push(<View key={linha} style={local.linhaDeToque}>{caixas}</View>);
  }
  return (
    <View style={local.mapaDeToques}>
      <Opcoes<string | null> opcoes={telas.slice(0, 6).map((id) => ({ id, texto: id }))} valor={tela} aoEscolher={setEscolhida} />
      <View style={local.aparelho}>{linhas}</View>
    </View>
  );
};

type Props = { tecnico: PainelTecnico; duasColunas: boolean; estreito: boolean; filtrandoAluno: boolean };

const Tecnico = ({ tecnico, duasColunas, estreito, filtrandoAluno }: Props) => {
  const [ordem, setOrdem] = useState<keyof typeof ORDENS>('erros');
  const chamadas = tecnico.api.slice().sort(ORDENS[ordem]);
  const totalDeChamadas = tecnico.api.reduce((soma, c) => soma + c.vezes, 0);
  const totalDeErros = tecnico.api.reduce((soma, c) => soma + c.erros, 0);

  const colunasDaApi: Coluna<Chamada>[] = [
    { titulo: 'Chamada', largura: 3.4, celula: (c) => <Celula forte>{c.chamada}</Celula> },
    { titulo: 'Vezes', largura: 0.8, alinhar: 'center', celula: (c) => <Celula>{c.vezes}</Celula> },
    { titulo: 'Erros', largura: 0.8, alinhar: 'center', celula: (c) => (c.erros ? <Selo texto={String(c.erros)} tom="vermelho" /> : <Celula apagado>0</Celula>) },
    { titulo: 'Médio', largura: 1, alinhar: 'center', celula: (c) => <Celula apagado={c.medio_ms < 1000}>{c.medio_ms} ms</Celula> },
  ];
  if (!estreito) colunasDaApi.push({ titulo: 'Máximo', largura: 1, alinhar: 'center', celula: (c) => <Celula apagado={c.max_ms < 3000}>{c.max_ms} ms</Celula> });

  return (
    <View style={local.tudo}>
      <Cartao titulo={`Atividade por hora (${tecnico.eventos} eventos)`}>
        <Barras valores={tecnico.por_hora} />
      </Cartao>

      {filtrandoAluno ? (
        <Cartao titulo="Linha do tempo do aluno">
          <ScrollView style={estilos.listaLonga} nestedScrollEnabled>
            {tecnico.linha_do_tempo.length === 0 ? <Text style={estilos.vazio}>Nada neste período.</Text> : null}
            {tecnico.linha_do_tempo.map((e, indice) => (
              <View key={`${e.quando}-${indice}`} style={local.evento}>
                <Text style={[estilos.detalhe, local.quando]}>{tempoRelativo(e.quando)}</Text>
                <View style={local.tipo}>
                  <Selo texto={e.tipo} tom={TIPOS[e.tipo] ?? 'cinza'} />
                </View>
                <View style={estilos.flex}>
                  <Text style={[estilos.celula, estilos.forte]} numberOfLines={1}>{e.nome}</Text>
                  {e.detalhe ? <Text style={estilos.detalhe} numberOfLines={2}>{e.detalhe}</Text> : null}
                </View>
              </View>
            ))}
          </ScrollView>
        </Cartao>
      ) : null}

      <View style={[estilos.colunas, !duasColunas && estilos.empilhado]}>
        <View style={duasColunas ? estilos.principal : estilos.cheia}>
          <Cartao
            titulo={`API: ${totalDeChamadas} chamadas, ${totalDeErros} com erro`}
            direita={
              <Opcoes<keyof typeof ORDENS>
                opcoes={[
                  { id: 'erros' as const, texto: 'Mais erros' },
                  { id: 'lentas' as const, texto: 'Mais lentas' },
                  { id: 'usadas' as const, texto: 'Mais usadas' },
                ]}
                valor={ordem}
                aoEscolher={setOrdem}
              />
            }>
            <ScrollView style={estilos.listaLonga} nestedScrollEnabled>
              <Tabela colunas={colunasDaApi} linhas={chamadas} chave={(c) => c.chamada} vazio="Nenhuma chamada neste período." />
            </ScrollView>
          </Cartao>
          <Cartao titulo="Aparelhos">
            <Tabela
              colunas={[
                { titulo: 'Aluno', largura: 2.4, celula: (a: PainelTecnico['aparelhos'][number]) => <Celula forte>{a.quem}</Celula> },
                { titulo: 'Aparelho', largura: 2, celula: (a: PainelTecnico['aparelhos'][number]) => <Celula>{a.aparelho ?? ONDE[a.plataforma ?? ''] ?? ''}</Celula> },
                { titulo: 'Sistema', largura: 1.2, celula: (a: PainelTecnico['aparelhos'][number]) => <Celula apagado>{a.sistema ?? ''}</Celula> },
                { titulo: 'Versão', largura: 1.6, celula: (a: PainelTecnico['aparelhos'][number]) => <Celula apagado>{a.versao_app ?? ''}</Celula> },
              ]}
              linhas={tecnico.aparelhos}
              chave={(a) => a.quem}
              vazio="Nenhum aparelho neste período."
            />
          </Cartao>
          <Cartao titulo={`Erros do app (${tecnico.erros.length})`}>
            <ScrollView style={estilos.listaCurta} nestedScrollEnabled>
              {tecnico.erros.length === 0 ? <Text style={estilos.vazio}>Nenhum erro neste período.</Text> : null}
              {tecnico.erros.map((e, indice) => (
                <View key={`${e.quando}-${indice}`} style={estilos.item}>
                  <View style={estilos.itemTopo}>
                    <Text style={[estilos.celula, estilos.forte]}>{e.quem} · {e.nome}</Text>
                    <Text style={estilos.detalhe}>{tempoRelativo(e.quando)}</Text>
                  </View>
                  <Text style={estilos.detalhe}>{e.mensagem}</Text>
                  {e.versao_app ? <Text style={estilos.detalhe}>{e.versao_app}</Text> : null}
                </View>
              ))}
            </ScrollView>
          </Cartao>
        </View>
        <View style={duasColunas ? estilos.lateral : estilos.cheia}>
          <Cartao titulo="Telas abertas">
            <Tabela
              colunas={[
                { titulo: 'Tela', largura: 2.4, celula: (t: PainelTecnico['telas'][number]) => <Celula forte>{t.tela}</Celula> },
                { titulo: 'Vezes', largura: 0.8, alinhar: 'center', celula: (t: PainelTecnico['telas'][number]) => <Celula>{t.vezes}</Celula> },
                { titulo: 'Tempo médio', largura: 1.2, alinhar: 'center', celula: (t: PainelTecnico['telas'][number]) => <Celula apagado>{t.medio_s} s</Celula> },
              ]}
              linhas={tecnico.telas}
              chave={(t) => t.tela}
              vazio="Nenhuma tela neste período."
            />
          </Cartao>
          <Cartao titulo="Ações">
            <Tabela
              colunas={[
                { titulo: 'Ação', largura: 2.4, celula: (a: PainelTecnico['acoes'][number]) => <Celula forte>{a.acao}</Celula> },
                { titulo: 'Vezes', largura: 0.8, alinhar: 'center', celula: (a: PainelTecnico['acoes'][number]) => <Celula>{a.vezes}</Celula> },
                { titulo: 'Alunos', largura: 0.8, alinhar: 'center', celula: (a: PainelTecnico['acoes'][number]) => <Celula apagado>{a.pessoas}</Celula> },
              ]}
              linhas={tecnico.acoes}
              chave={(a) => a.acao}
              vazio="Nenhuma ação neste período."
            />
          </Cartao>
          <Cartao titulo="Mapa de toques">
            <MapaDeToques toques={tecnico.toques} />
          </Cartao>
        </View>
      </View>
    </View>
  );
};

const local = StyleSheet.create({
  tudo: { gap: spacing.base },
  barras: { flexDirection: 'row', alignItems: 'flex-end', height: 130, gap: 3 },
  barraCaixa: { flex: 1, height: '100%', justifyContent: 'flex-end', alignItems: 'center' },
  barra: { width: '100%', maxHeight: 108, backgroundColor: colors.primary.main, borderRadius: 3 },
  hora: { ...textStyles.caption, fontSize: 10, color: colors.text.secondary },
  evento: { flexDirection: 'row', gap: spacing.sm, paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border.light },
  quando: { width: 96 },
  tipo: { width: 74 },
  mapaDeToques: { gap: spacing.md, alignItems: 'center' },
  aparelho: { width: 210, borderWidth: 3, borderColor: colors.neutral[300], borderRadius: 18, overflow: 'hidden' },
  linhaDeToque: { flexDirection: 'row' },
  celulaDeToque: { flex: 1, height: 36, alignItems: 'center', justifyContent: 'center', borderWidth: 0.5, borderColor: colors.neutral[200] },
  toqueNumero: { ...textStyles.caption, fontSize: 10, color: colors.text.primary, fontWeight: '700' },
  toqueClaro: { color: '#FFFFFF' },
});

export default Tecnico;
