/**
 * Prévia do mapa dentro do card AGORA: posição do ônibus e paradas, sem
 * interação. Busca a posição a cada 15 s no mesmo endpoint da tela
 * LocalizacaoOnibus. Tocar no mapa chama onPress.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { guardarParadas, guardarPosicaoDoOnibus, lerParadas, lerPosicaoRecente, semAsParadas } from '../utils/mapaDaViagem';
import DialogoConfirmacao from './DialogoConfirmacao';
import { useABordo } from '../hooks/useABordo';
import { colors, spacing, textStyles } from '../theme';
import Icon, { IconNames } from './Icon';
import { LocationMap, useRotaPlanejada, paradasRestantesPorProximidade } from '../features/map/index';
import { motoristaService } from '../services/motoristaService';
import { alunoService } from '../services';
import { unwrapItems } from '../types';
import type { PontoFlatResponse } from '../types';

const INTERVALO_MS = 15_000;

type Props = {
  rotaId?: string;
  // IDA, VOLTA ou CIRCULAR: o mapa mostra só os pontos que valem nesse sentido.
  sentido?: string;
  viagemId?: string;
  embarqueId?: string;
  confirmada?: boolean;
  statusViagem?: string;
  // Cancela a presença (resposta "Desci" do diálogo). Devolve true quando deu certo.
  aoDesci?: () => Promise<boolean>;
  altura?: number;
  onPress: () => void;
};

type LatLng = { latitude: number; longitude: number };

const MiniMapaOnibus = ({
  rotaId,
  sentido,
  viagemId,
  embarqueId,
  confirmada = false,
  statusViagem,
  aoDesci,
  altura = 220,
  onPress,
}: Props) => {
  // Abre com o que a tela grande do mapa acabou de buscar, se for recente, e atualiza por trás.
  const [pontosDaRota, setPontos] = useState<PontoFlatResponse[]>(
    () => (lerParadas(rotaId, sentido) as PontoFlatResponse[] | undefined) ?? [],
  );
  const [posicao, setPosicao] = useState<LatLng | null>(() => lerPosicaoRecente(viagemId));
  const [semAluno, setSemAluno] = useState<string[]>([]);
  const pontos = useMemo(
    () => semAsParadas(pontosDaRota, semAluno) as PontoFlatResponse[],
    [pontosDaRota, semAluno],
  );
  const emFoco = useIsFocused();
  const { aBordo, posicaoAluno, dialogoProps } = useABordo({
    viagemId,
    confirmada,
    statusViagem,
    ativo: emFoco,
    aoDesci: aoDesci ?? (async () => false),
  });
  // A bordo o ônibus segue o GPS do aluno e o polling do motorista para.
  const posicaoMapa = aBordo ? posicaoAluno : posicao;
  const rotaPlanejada = useRotaPlanejada(
    posicaoMapa,
    paradasRestantesPorProximidade(pontos, posicaoMapa),
    statusViagem === 'EM_ANDAMENTO',
  );

  useEffect(() => {
    if (!rotaId) return;
    let ativo = true;
    alunoService
      .listarPontosRota(rotaId, sentido)
      .then(unwrapItems)
      .then((lista) => {
        if (!ativo) return;
        setPontos(lista as PontoFlatResponse[]);
        guardarParadas(rotaId, sentido, lista);
      })
      .catch(() => {});
    return () => {
      ativo = false;
    };
  }, [rotaId, sentido]);

  useEffect(() => {
    // Só aluno confirmado vê o ônibus: sem confirmar, o servidor responde 403 e a espera enganaria.
    // Fora de foco (a tela grande do mapa aberta por cima) a consulta para: ela já pede a mesma coisa.
    if (!viagemId || !confirmada || !emFoco) return;
    let ativo = true;
    const buscar = async () => {
      try {
        const dados = (await motoristaService.obterLocalizacao(viagemId, { semErro: true })) as unknown as Record<string, number>;
        const fora = (dados as unknown as { pontos_sem_aluno?: string[] }).pontos_sem_aluno;
        if (ativo && fora) setSemAluno(fora);
        const valida = typeof dados.latitude === 'number' && typeof dados.longitude === 'number';
        if (ativo && valida) {
          const nova = { latitude: dados.latitude, longitude: dados.longitude };
          setPosicao(nova);
          guardarPosicaoDoOnibus(viagemId, nova);
        }
      } catch {
        // Sem posição nova, o mapa fica com a última leitura (ou com o aviso de espera).
      }
    };
    buscar();
    // A bordo basta uma consulta, pelas paradas fora do trajeto: a posição vem do GPS do aluno.
    const intervalo = aBordo ? undefined : setInterval(buscar, INTERVALO_MS);
    return () => {
      ativo = false;
      clearInterval(intervalo);
    };
  }, [viagemId, aBordo, confirmada, emFoco]);

  if (!posicaoMapa) {
    const textoEspera = confirmada ? 'Aguardando sinal do ônibus' : 'Confirme sua presença para ver o ônibus';
    return (
      <TouchableOpacity
        style={[styles.caixa, styles.espera, { height: altura }]}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${textoEspera}, toque para abrir o mapa`}>
        <Icon name={IconNames.bus} size="lg" color={colors.neutral[400]} style={undefined} />
        <Text style={styles.esperaTexto}>{textoEspera}</Text>
      </TouchableOpacity>
    );
  }

  // O toque simples vem do próprio mapa (previa + onToque), porque no nativo o
  // WebView consome os toques e um botão por cima bloquearia a pinça.
  return (
    <View
      style={[styles.caixa, { height: altura }]}
      accessibilityLabel="Mapa do ônibus, toque para abrir, pinça para dar zoom">
      <LocationMap
        pontosRota={pontos}
        posicaoOnibus={posicaoMapa}
        proximaParadaId={embarqueId ?? null}
        rotaCoordenadas={rotaPlanejada}
        previa
        onToque={onPress}
      />
      <DialogoConfirmacao {...dialogoProps} />
    </View>
  );
};

const styles = StyleSheet.create({
  caixa: {
    marginTop: spacing.base,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#EAF1FD',
  },
  espera: { alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  esperaTexto: { ...textStyles.bodySmall, color: colors.text.secondary, fontWeight: '600' },
});

export default MiniMapaOnibus;
