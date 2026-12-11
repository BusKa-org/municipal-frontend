/**
 * Cartão de próxima viagem (aluno e motorista). O conteúdo principal é um único botão;
 * os filhos (ex.: "Iniciar viagem") ficam abaixo, fora desse botão.
 * shortcut: fundo sólido porque o app não tem biblioteca de degradê; trocar por
 * colors.gradients quando houver uma.
 */
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, spacing, textStyles } from '../theme';
import Icon, { IconNames } from './Icon';
import Tappable from './Tappable';

// Cor do cartão e da etiqueta de data, por tom. Sem tom (motorista) o cartão fica como sempre foi.
const TONS = {
  agora: { fundo: '#047857', etiquetaFundo: '#BBF7D0', etiquetaTexto: '#064E3B' },
  hoje: { fundo: '#0D5BCF', etiquetaFundo: '#FFFFFF', etiquetaTexto: '#0D5BCF' },
  amanha: { fundo: '#475569', etiquetaFundo: '#E2E8F0', etiquetaTexto: '#334155' },
  depois: { fundo: '#475569', etiquetaFundo: '#E2E8F0', etiquetaTexto: '#334155' },
};

const TripHeroCard = ({
  dayLabel,
  tom = '',
  preencher = false,
  time,
  statusLabel,
  statusColor = colors.success.main,
  statusIcon = IconNames.checkCircle,
  title,
  subtitle = '',
  onPress,
  accessibilityLabel,
  fundo = undefined,
  children = undefined,
}) => (
  <View
    style={[
      styles.card,
      preencher ? styles.preencher : null,
      tom ? { backgroundColor: TONS[tom].fundo } : null,
      fundo ? { backgroundColor: fundo } : null,
    ]}>
    <Tappable
      navega
      style={preencher ? styles.preencher : undefined}
      onPress={onPress}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}>
      <View style={styles.topRow}>
        {tom ? (
          <View style={[styles.etiqueta, { backgroundColor: TONS[tom].etiquetaFundo }]}>
            <Text style={[styles.etiquetaTexto, { color: TONS[tom].etiquetaTexto }]}>{dayLabel}</Text>
          </View>
        ) : (
          <Text style={styles.day}>{dayLabel}</Text>
        )}
        {statusLabel ? (
          <View style={[styles.badge, { backgroundColor: statusColor }]}>
            <Icon name={statusIcon} size="xs" color="#FFFFFF" />
            <Text style={styles.badgeText}>{statusLabel}</Text>
          </View>
        ) : null}
      </View>
      <Text style={styles.time}>{time}</Text>
      <View style={styles.bottomRow}>
        <View style={styles.titleWrap}>
          <Text style={styles.title}>{title}</Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>
        <View style={styles.arrow}>
          <Icon name={IconNames.chevronRight} size="md" color="#FFFFFF" />
        </View>
      </View>
    </Tappable>
    {children}
  </View>
);

const styles = StyleSheet.create({
  // No carrossel todos os cartões têm a altura do maior; os botões ficam colados embaixo.
  preencher: { flex: 1 },
  card: {
    margin: spacing.base,
    marginTop: spacing.lg,
    padding: spacing.xl,
    // Fundo sólido escuro: todo o conteúdo é branco ou quase.
    backgroundColor: '#0D5BCF',
    borderRadius: 24,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  day: { ...textStyles.caption, color: '#DBEAFE', letterSpacing: 2, fontWeight: '700' },
  etiqueta: { paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: 999 },
  etiquetaTexto: { ...textStyles.caption, letterSpacing: 2, fontWeight: '800' },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 999,
  },
  badgeText: { ...textStyles.caption, color: '#FFFFFF', fontWeight: '700' },
  time: { ...textStyles.display2, fontSize: 52, lineHeight: 60, color: '#FFFFFF', marginTop: spacing.sm },
  bottomRow: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.xs },
  titleWrap: { flex: 1 },
  title: { ...textStyles.h3, color: '#FFFFFF' },
  subtitle: { ...textStyles.bodySmall, color: '#DBEAFE', marginTop: 2 },
  arrow: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: spacing.md,
  },
});

export default TripHeroCard;
