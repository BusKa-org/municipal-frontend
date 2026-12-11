/**
 * Carrossel horizontal de cartões. Cada cartão ocupa quase a largura toda e a ponta do próximo
 * aparece na borda, para o aluno perceber que dá para deslizar; bolinhas embaixo mostram a posição.
 * Com um cartão só, ele ocupa a largura inteira e não há bolinhas.
 */
import React, { useState } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { colors, spacing } from '../theme';

// Largura que fica livre à direita do cartão para mostrar a ponta do seguinte.
export const PONTA_DO_PROXIMO = 40;

const NO_SITE = Platform.OS === 'web';

// Posição do cartão mais perto do deslocamento atual.
export const indiceDoDeslocamento = (deslocamento, passo, total) => {
  if (passo <= 0) return 0;
  const indice = Math.round(deslocamento / passo);
  return Math.max(0, Math.min(total - 1, indice));
};

const CarrosselViagens = ({ itens, renderItem, rotulo = 'Próximas viagens. Deslize para o lado para ver as outras.' }) => {
  const [largura, setLargura] = useState(0);
  const [atual, setAtual] = useState(0);
  const varios = itens.length > 1;
  const passo = varios ? Math.max(largura - PONTA_DO_PROXIMO, 0) : largura;

  const aoRolar = evento => {
    setAtual(indiceDoDeslocamento(evento.nativeEvent.contentOffset.x, passo, itens.length));
  };

  return (
    <View onLayout={evento => setLargura(evento.nativeEvent.layout.width)} accessibilityLabel={varios ? rotulo : undefined}>
      {largura > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          // Celular: encaixa de cartão em cartão e uma puxada forte não passa de um só (iOS).
          snapToInterval={varios ? passo : undefined}
          snapToAlignment="start"
          decelerationRate="fast"
          disableIntervalMomentum
          // Site: o react-native-web ignora snapToInterval, então o encaixe é o do navegador.
          style={NO_SITE && varios ? styles.encaixeNoSite : undefined}
          scrollEnabled={varios}
          onScroll={aoRolar}
          scrollEventThrottle={32}>
          {itens.map(item => (
            <View key={item.id} style={[{ width: passo }, NO_SITE && varios ? styles.paginaEncaixada : null]}>
              {renderItem(item)}
            </View>
          ))}
        </ScrollView>
      ) : null}
      {varios ? (
        <View style={styles.bolinhas} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {itens.map((item, indice) => (
            <View key={item.id} style={[styles.bolinha, indice === atual && styles.bolinhaAtual]} />
          ))}
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  // scroll-snap do navegador: mandatory sempre para num cartão, stop always impede atravessar vários
  // de uma puxada só.
  encaixeNoSite: { scrollSnapType: 'x mandatory' },
  paginaEncaixada: { scrollSnapAlign: 'start', scrollSnapStop: 'always' },
  bolinhas: { flexDirection: 'row', justifyContent: 'center', gap: spacing.xs, marginTop: -spacing.xs, marginBottom: spacing.sm },
  bolinha: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.neutral[300] },
  bolinhaAtual: { width: 22, backgroundColor: colors.primary.main },
});

export default CarrosselViagens;
