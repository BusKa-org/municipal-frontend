/** Os blocos que olham o agora: o que pede atenção, o mapa da viagem e o funil de adoção. */
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Icon, { IconNames } from '../../../components/Icon';
import { LocationMap } from '../../../features/map/index';
import { borderRadius, colors, spacing, textStyles } from '../../../theme';
import type { PainelDados } from '../../../services/painelService';
import { tempoRelativo } from '../../../utils/tempoRelativo';
import { Cartao, Selo, estilos } from './comum';

export const Atencao = ({ avisos }: { avisos: PainelDados['atencao'] }) => (
  <Cartao titulo={avisos.length ? `Precisa de atenção (${avisos.length})` : 'Precisa de atenção'}>
    {avisos.length === 0 ? (
      <View style={local.aviso}>
        <Icon name={IconNames.checkCircle} size="md" color={colors.success.dark} style={undefined} />
        <Text style={local.texto}>Tudo certo por enquanto.</Text>
      </View>
    ) : null}
    {avisos.map((a) => (
      <View key={a.texto} style={[local.aviso, a.nivel === 'alto' ? local.alto : local.medio]}>
        <Icon name={a.nivel === 'alto' ? IconNames.warning : IconNames.info} size="md" color={a.nivel === 'alto' ? colors.error.dark : '#92400E'} style={undefined} />
        <Text style={local.texto}>{a.texto}</Text>
      </View>
    ))}
  </Cartao>
);

export const MapaDaViagem = ({ mapa }: { mapa: PainelDados['mapa'] }) => {
  if (!mapa) {
    return (
      <Cartao titulo="Ônibus ao vivo">
        <Text style={estilos.vazio}>Nenhuma viagem hoje.</Text>
      </Cartao>
    );
  }
  const visitadas: string[] = [];
  let proxima: string | null = null;
  for (const parada of mapa.paradas) {
    if (parada.visitado) visitadas.push(parada.id);
    else if (!proxima) proxima = parada.id;
  }
  const situacao = mapa.onibus ? `Última posição ${tempoRelativo(mapa.onibus.atualizado_em)}` : 'Sem posição ainda';
  return (
    <Cartao
      titulo={`Ônibus ao vivo · ${mapa.horario} · ${mapa.rota}`}
      direita={
        <Selo
          texto={mapa.compartilhando_agora ? `${mapa.compartilhando_agora} compartilhando` : 'Ninguém compartilhando'}
          tom={mapa.compartilhando_agora ? 'verde' : 'cinza'}
        />
      }>
      <View style={local.mapa}>
        <LocationMap
          pontosRota={mapa.paradas}
          posicaoOnibus={mapa.onibus}
          proximaParadaId={proxima}
          paradasVisitadasIds={visitadas}
          seguirOnibus={false}
        />
      </View>
      <Text style={estilos.detalhe}>{situacao}. Aparece só o ônibus, sem a posição de cada aluno.</Text>
    </Cartao>
  );
};

export const Funil = ({ passos }: { passos: PainelDados['funil'] }) => {
  const inicio = passos[0]?.total || 1;
  return (
    <Cartao titulo="Funil de adoção">
      {passos.map((p, indice) => {
        const anterior = indice > 0 ? passos[indice - 1].total : 0;
        return (
          <View key={p.passo} accessible accessibilityLabel={`${p.passo}: ${p.total}`}>
            <View style={estilos.itemTopo}>
              <Text style={[estilos.celula, estilos.forte]}>{p.passo}</Text>
              <Text style={estilos.detalhe}>
                {p.total}
                {anterior ? ` · ${Math.round((p.total / anterior) * 100)}% do passo anterior` : ''}
              </Text>
            </View>
            <View style={local.trilho}>
              <View style={[local.barra, { width: `${Math.min(100, (p.total / inicio) * 100)}%` }]} />
            </View>
          </View>
        );
      })}
    </Cartao>
  );
};

const local = StyleSheet.create({
  aviso: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, borderRadius: borderRadius.md },
  alto: { backgroundColor: colors.error.light },
  medio: { backgroundColor: colors.warning.light },
  texto: { ...textStyles.bodySmall, color: colors.text.primary, flex: 1, fontWeight: '600' },
  mapa: { height: 380, borderRadius: borderRadius.md, overflow: 'hidden', backgroundColor: colors.neutral[100] },
  trilho: { height: 10, borderRadius: 5, backgroundColor: colors.neutral[100], overflow: 'hidden', marginTop: 4 },
  barra: { height: 10, borderRadius: 5, backgroundColor: colors.primary.main },
});
