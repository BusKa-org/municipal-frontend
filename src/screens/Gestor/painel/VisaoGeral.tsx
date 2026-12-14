/** Aba "Visão geral": viagens do dia, alunos e relatos (com a imagem enviada junto). */
import React, { useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { borderRadius, colors, spacing, textStyles } from '../../../theme';
import { buscarCaptura } from '../../../services/painelService';
import type { PainelDados, PainelRelato } from '../../../services/painelService';
import { ehHoje, tempoRelativo } from '../../../utils/tempoRelativo';
import { Atencao, Funil, MapaDaViagem } from './Momento';
import { Cartao, Celula, Coluna, ONDE, Opcoes, Pessoa, Selo, Tabela, Tom, estilos } from './comum';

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

const semAcento = (texto: string) => texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const Relato = ({ relato }: { relato: PainelRelato }) => {
  const [imagem, setImagem] = useState<string | null>(null);
  const alternarImagem = async () => {
    if (imagem) return setImagem(null);
    try {
      setImagem(await buscarCaptura(relato.id));
    } catch {
      setImagem(null);
    }
  };
  const aparelho = [relato.aparelho, relato.sistema, relato.tamanho_tela, relato.versao_app].filter(Boolean).join(' · ');
  return (
    <View style={estilos.item}>
      <View style={estilos.itemTopo}>
        <Selo texto={TIPOS_DE_RELATO[relato.tipo]?.texto ?? relato.tipo} tom={TIPOS_DE_RELATO[relato.tipo]?.tom ?? 'cinza'} />
        <Text style={estilos.detalhe}>{tempoRelativo(relato.quando)}</Text>
      </View>
      <Text style={estilos.mensagem}>{relato.mensagem}</Text>
      <Text style={estilos.detalhe}>{[relato.quem, relato.tela].filter(Boolean).join(' · ')}</Text>
      {aparelho ? <Text style={estilos.detalhe}>{aparelho}</Text> : null}
      {relato.tem_imagem ? (
        <TouchableOpacity onPress={alternarImagem} accessibilityRole="button" accessibilityLabel={imagem ? 'Esconder a imagem' : 'Ver a imagem da tela'}>
          <Text style={local.link}>{imagem ? 'Esconder imagem' : 'Ver imagem'}</Text>
        </TouchableOpacity>
      ) : null}
      {imagem ? <Image source={{ uri: imagem }} style={local.imagem} resizeMode="contain" /> : null}
    </View>
  );
};

type Props = { dados: PainelDados; duasColunas: boolean; estreito: boolean; aoFiltrarAluno: (id: string) => void };

const VisaoGeral = ({ dados, duasColunas, estreito, aoFiltrarAluno }: Props) => {
  const [lista, setLista] = useState<'app' | 'aguardando'>('app');
  const [situacao, setSituacao] = useState<'todos' | 'hoje' | 'nunca'>('todos');
  const [busca, setBusca] = useState('');
  const combina = (nome: string) => semAcento(nome).includes(semAcento(busca.trim()));

  // Quem usou por último primeiro; quem nunca entrou no fim.
  const alunos = dados.alunos
    .filter((a) => combina(a.nome))
    .filter((a) => situacao !== 'hoje' || ehHoje(a.ultimo_uso))
    .filter((a) => situacao !== 'nunca' || !a.ultimo_uso)
    .sort((a, b) => (b.ultimo_uso ?? '').localeCompare(a.ultimo_uso ?? ''));
  const aguardando = dados.convites.aguardando.filter((c) => combina(c.nome));

  const colunasDeViagens: Coluna<PainelDados['viagens'][number]>[] = [
    { titulo: 'Saída', largura: estreito ? 1.3 : 0.8, celula: (v) => <Text style={local.hora} numberOfLines={1}>{v.horario}</Text> },
    { titulo: 'Rota', largura: 2.2, celula: (v) => <Celula forte>{v.rota}</Celula> },
  ];
  const colunasDeAlunos: Coluna<PainelDados['alunos'][number]>[] = [
    { titulo: 'Aluno', largura: 3, celula: (a) => <Pessoa nome={a.nome} destaque={ehHoje(a.ultimo_uso)} /> },
    { titulo: 'Último uso', largura: 1.6, celula: (a) => <Celula apagado={!a.ultimo_uso}>{a.ultimo_uso ? tempoRelativo(a.ultimo_uso) : 'Nunca entrou'}</Celula> },
  ];
  if (!estreito) {
    colunasDeViagens.push({
      titulo: 'Situação',
      largura: 2,
      celula: (v) => <Selo texto={SITUACOES[v.status]?.texto ?? v.status} tom={SITUACOES[v.status]?.tom ?? 'cinza'} />,
    });
    colunasDeAlunos.push(
      { titulo: 'Onde', largura: 1, celula: (a) => (a.plataforma ? <Selo texto={ONDE[a.plataforma] ?? a.plataforma} tom="cinza" /> : null) },
      { titulo: 'Versão', largura: 1.2, celula: (a) => <Celula apagado>{a.versao_app ?? ''}</Celula> },
    );
  }
  colunasDeViagens.push(
    { titulo: 'Conf.', largura: 1, alinhar: 'center', celula: (v) => <Celula apagado={v.confirmados === 0}>{v.confirmados}</Celula> },
    { titulo: 'Comp.', largura: 1.2, alinhar: 'center', celula: (v) => <Celula apagado={v.compartilharam === 0}>{v.compartilharam}</Celula> },
    { titulo: 'Mapa', largura: 1.1, alinhar: 'center', celula: (v) => <Celula apagado={v.viram_mapa === 0}>{v.viram_mapa}</Celula> },
  );
  if (!estreito) {
    colunasDeViagens.push({ titulo: 'GPS', largura: 1, alinhar: 'center', celula: (v) => <Celula apagado={v.posicoes_gps === 0}>{v.posicoes_gps}</Celula> });
  }

  return (
    <View style={estilos.cheia}>
      <Atencao avisos={dados.atencao} />
      <View style={[estilos.colunas, !duasColunas && estilos.empilhado]}>
      <View style={duasColunas ? estilos.principal : estilos.cheia}>
        <MapaDaViagem mapa={dados.mapa} />
        <Cartao titulo="Viagens de hoje">
          <Tabela colunas={colunasDeViagens} linhas={dados.viagens} chave={(v) => `${v.horario}-${v.rota}`} vazio="Nenhuma viagem hoje." />
          <Text style={estilos.detalhe}>Conf.: confirmaram presença. Comp.: compartilharam a posição. Mapa: abriram o mapa.</Text>
        </Cartao>
        <Cartao
          titulo="Alunos"
          direita={
            <Opcoes<'app' | 'aguardando'>
              opcoes={[
                { id: 'app' as const, texto: `No app (${dados.alunos.length})` },
                { id: 'aguardando' as const, texto: `Aguardando (${dados.convites.aguardando.length})` },
              ]}
              valor={lista}
              aoEscolher={setLista}
            />
          }>
          <View style={local.filtros}>
            <TextInput
              style={local.busca}
              value={busca}
              onChangeText={setBusca}
              placeholder="Buscar pelo nome"
              placeholderTextColor={colors.text.hint}
              accessibilityLabel="Buscar aluno pelo nome"
            />
            {lista === 'app' ? (
              <Opcoes<'todos' | 'hoje' | 'nunca'>
                opcoes={[
                  { id: 'todos' as const, texto: 'Todos' },
                  { id: 'hoje' as const, texto: 'Usaram hoje' },
                  { id: 'nunca' as const, texto: 'Nunca entraram' },
                ]}
                valor={situacao}
                aoEscolher={setSituacao}
              />
            ) : null}
          </View>
          <ScrollView style={estilos.listaLonga} nestedScrollEnabled>
            {lista === 'app' ? (
              <Tabela colunas={colunasDeAlunos} linhas={alunos} chave={(a) => a.id} vazio="Ninguém com esse filtro." aoTocar={(a) => aoFiltrarAluno(a.id)} />
            ) : (
              <Tabela
                colunas={[
                  { titulo: 'Convidado', largura: 3, celula: (c: PainelDados['convites']['aguardando'][number]) => <Pessoa nome={c.nome} /> },
                  { titulo: 'Enviado', largura: 1.6, celula: (c: PainelDados['convites']['aguardando'][number]) => <Celula apagado>{tempoRelativo(c.enviado_em)}</Celula> },
                ]}
                linhas={aguardando}
                chave={(c) => `${c.nome}-${c.enviado_em}`}
                vazio="Ninguém aguardando com esse filtro."
              />
            )}
          </ScrollView>
        </Cartao>
      </View>
      <View style={duasColunas ? estilos.lateral : estilos.cheia}>
        <Funil passos={dados.funil} />
        <Cartao titulo={`Relatos (${dados.relatos.length})`}>
          <ScrollView style={local.relatos} nestedScrollEnabled>
            {dados.relatos.length === 0 ? <Text style={estilos.vazio}>Nenhum relato com esse filtro.</Text> : null}
            {dados.relatos.map((r) => (
              <Relato key={r.id} relato={r} />
            ))}
          </ScrollView>
        </Cartao>
      </View>
      </View>
    </View>
  );
};

const local = StyleSheet.create({
  hora: { ...textStyles.body, color: colors.primary.main, fontWeight: '800' },
  filtros: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  busca: { flexGrow: 1, flexBasis: 180, minHeight: 44, borderWidth: 1.5, borderColor: colors.border.light, borderRadius: borderRadius.md, paddingHorizontal: spacing.md, fontSize: 14, color: colors.text.primary },
  relatos: { maxHeight: 820 },
  link: { ...textStyles.bodySmall, color: colors.primary.main, fontWeight: '700' },
  imagem: { width: '100%', height: 420, backgroundColor: colors.neutral[100], borderRadius: borderRadius.md },
});

export default VisaoGeral;
