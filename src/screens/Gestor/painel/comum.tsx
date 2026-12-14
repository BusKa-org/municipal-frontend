/** Peças usadas pelas duas abas do painel web do gestor. */
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { borderRadius, colors, shadows, spacing, textStyles } from '../../../theme';
import { iniciais } from '../../../utils/saudacao';

export const TONS = {
  verde: { fundo: colors.success.light, texto: colors.success.dark },
  azul: { fundo: colors.primary.lighter, texto: colors.primary.dark },
  cinza: { fundo: colors.neutral[100], texto: colors.text.secondary },
  vermelho: { fundo: colors.error.light, texto: colors.error.dark },
  amarelo: { fundo: colors.warning.light, texto: '#92400E' },
};
export type Tom = keyof typeof TONS;

export const ONDE: Record<string, string> = { android: 'Android', web: 'Navegador', ios: 'iPhone' };

export const Selo = ({ texto, tom }: { texto: string; tom: Tom }) => (
  <View style={[estilos.selo, { backgroundColor: TONS[tom].fundo }]}>
    <Text style={[estilos.seloTexto, { color: TONS[tom].texto }]}>{texto}</Text>
  </View>
);

export const Cartao = ({ titulo, direita, children }: { titulo: string; direita?: React.ReactNode; children: React.ReactNode }) => (
  <View style={estilos.cartao}>
    <View style={estilos.cartaoTopo}>
      <Text style={estilos.cartaoTitulo} accessibilityRole="header">{titulo}</Text>
      {direita}
    </View>
    {children}
  </View>
);

// Grupo de botões em pílula, um ligado por vez. Serve para as abas e para os filtros.
export function Opcoes<T extends string | number | null>({ opcoes, valor, aoEscolher }: { opcoes: { id: T; texto: string }[]; valor: T; aoEscolher: (id: T) => void }) {
  return (
    <View style={estilos.opcoes} accessibilityRole="tablist">
      {opcoes.map((opcao) => (
        <TouchableOpacity
          key={String(opcao.id)}
          style={[estilos.opcao, valor === opcao.id && estilos.opcaoLigada]}
          onPress={() => aoEscolher(opcao.id)}
          accessibilityRole="tab"
          accessibilityState={{ selected: valor === opcao.id }}>
          <Text style={[estilos.opcaoTexto, valor === opcao.id && estilos.opcaoTextoLigado]}>{opcao.texto}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

export type Coluna<T> = { titulo: string; largura: number; alinhar?: 'center'; celula: (linha: T) => React.ReactNode };

// Tabela em flex: a largura de cada coluna é a proporção dela na linha.
export function Tabela<T>({ colunas, linhas, chave, vazio, aoTocar }: { colunas: Coluna<T>[]; linhas: T[]; chave: (linha: T) => string; vazio: string; aoTocar?: (linha: T) => void }) {
  if (linhas.length === 0) return <Text style={estilos.vazio}>{vazio}</Text>;
  const celula = (coluna: Coluna<T>) => [{ flex: coluna.largura, minWidth: 0 }, coluna.alinhar === 'center' && estilos.centro];
  return (
    <View accessibilityRole={'table' as never}>
      <View style={[estilos.linha, estilos.linhaTitulos]}>
        {colunas.map((c) => (
          <Text key={c.titulo} style={[estilos.coluna, celula(c)]} numberOfLines={1}>{c.titulo}</Text>
        ))}
      </View>
      {linhas.map((linha) => {
        const conteudo = colunas.map((c) => (
          <View key={c.titulo} style={celula(c)}>{c.celula(linha)}</View>
        ));
        return aoTocar ? (
          <TouchableOpacity key={chave(linha)} style={estilos.linha} onPress={() => aoTocar(linha)}>{conteudo}</TouchableOpacity>
        ) : (
          <View key={chave(linha)} style={estilos.linha}>{conteudo}</View>
        );
      })}
    </View>
  );
}

export const Celula = ({ children, forte, apagado }: { children: React.ReactNode; forte?: boolean; apagado?: boolean }) => (
  <Text style={[estilos.celula, forte && estilos.forte, apagado && estilos.apagado]} numberOfLines={1}>{children}</Text>
);

export const Pessoa = ({ nome, destaque }: { nome: string; destaque?: boolean }) => (
  <View style={estilos.pessoa}>
    <View style={[estilos.avatar, destaque && estilos.avatarHoje]}>
      <Text style={[estilos.avatarTexto, destaque && estilos.avatarTextoHoje]}>{iniciais(nome)}</Text>
    </View>
    <Text style={[estilos.celula, estilos.forte, estilos.flex]} numberOfLines={1}>{nome}</Text>
  </View>
);

export const estilos = StyleSheet.create({
  colunas: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.base },
  empilhado: { flexDirection: 'column', alignItems: 'stretch' },
  principal: { flex: 1.9, minWidth: 0, gap: spacing.base },
  lateral: { flex: 1, minWidth: 0, gap: spacing.base },
  cheia: { width: '100%', gap: spacing.base },
  cartao: { backgroundColor: colors.background.paper, borderRadius: borderRadius.lg, padding: spacing.lg, gap: spacing.md, ...shadows.sm },
  cartaoTopo: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  cartaoTitulo: { ...textStyles.h4, color: colors.text.primary },
  opcoes: { flexDirection: 'row', flexWrap: 'wrap', backgroundColor: colors.neutral[100], borderRadius: 999, padding: 4 },
  opcao: { minHeight: 36, paddingHorizontal: spacing.md, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  opcaoLigada: { backgroundColor: colors.background.paper, ...shadows.sm },
  opcaoTexto: { ...textStyles.bodySmall, color: colors.text.secondary, fontWeight: '700' },
  opcaoTextoLigado: { color: colors.primary.main },
  linha: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 48, borderBottomWidth: 1, borderBottomColor: colors.border.light },
  linhaTitulos: { minHeight: 32 },
  coluna: { ...textStyles.caption, color: colors.text.secondary, fontWeight: '700' },
  centro: { alignItems: 'center', textAlign: 'center' },
  celula: { ...textStyles.bodySmall, color: colors.text.primary },
  forte: { fontWeight: '700' },
  apagado: { color: colors.text.secondary },
  flex: { flex: 1, minWidth: 0 },
  pessoa: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  avatar: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.neutral[100] },
  avatarHoje: { backgroundColor: colors.success.light },
  avatarTexto: { fontSize: 12, fontWeight: '800', color: colors.text.secondary },
  avatarTextoHoje: { color: colors.success.dark },
  selo: { alignSelf: 'flex-start', paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: 999 },
  seloTexto: { ...textStyles.caption, fontWeight: '700' },
  listaLonga: { maxHeight: 520 },
  listaCurta: { maxHeight: 300 },
  item: { paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border.light, gap: 4 },
  itemTopo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  mensagem: { ...textStyles.bodySmall, color: colors.text.primary },
  detalhe: { ...textStyles.caption, color: colors.text.secondary },
  vazio: { ...textStyles.body, color: colors.text.secondary, textAlign: 'center', paddingVertical: spacing.lg },
});
