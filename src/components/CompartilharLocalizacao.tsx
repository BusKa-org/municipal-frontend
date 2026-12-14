/**
 * Demo: cartão para o aluno confirmado compartilhar a localização do ônibus quando o motorista
 * não usa o app, e para pedir aos colegas que compartilhem. Some sozinho quando o servidor não
 * liga o recurso (chave localizacao_colaborativa), então fora da demo a tela fica como sempre foi.
 * Com `compacto` vira só um botão, para a home do aluno.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { borderRadius, colors, spacing, textStyles } from '../theme';
import DialogoConfirmacao from './DialogoConfirmacao';
import FolhaMotivos from './FolhaMotivos';
import { IconNames } from './Icon';
import { registrarAcao } from '../utils/telemetriaFila';
import { useToast } from './Toast';
import {
  buscarEstado,
  escutarCompartilhamento,
  estadoDaSessao,
  iniciarCompartilhamento,
  marcarChegada,
  motivoDaParada,
  pararCompartilhamento,
  pedirLocalizacao,
  responderChegada,
  viagemEmQueChegou,
} from '../services/compartilharLocalizacao';
import type { EstadoColaborativo } from '../services/compartilharLocalizacao';
import { avisoSemCompartilhamento, mensagemDoPedido } from '../utils/colaborativa';
import { abrirAjustesDeBateria, bateriaRestringida } from '../services/servicoViagem';
import { useRecurso } from '../hooks/useRecurso';
import { LOCALIZACAO_COLABORATIVA } from '../utils/recursosStore';

const RELER_ESTADO_MS = 20_000;

type Props = {
  viagemId?: string;
  /** Só o botão, sem texto nem "Pedir aos colegas". */
  compacto?: boolean;
  /** Na variante compacta, botão azul para fundo claro (o padrão é branco, para cartão azul). */
  sobreFundoClaro?: boolean;
  /** Chamado depois que o compartilhamento começou (a home leva o aluno ao mapa). */
  aoComecar?: () => void;
};

const CompartilharLocalizacao: React.FC<Props> = ({ viagemId, compacto = false, sobreFundoClaro = false, aoComecar }) => {
  const ligado = useRecurso(LOCALIZACAO_COLABORATIVA);
  const toast = useToast();
  const emFoco = useIsFocused();
  const [estado, setEstado] = useState<EstadoColaborativo | null>(null);
  const [euCompartilho, setEuCompartilho] = useState(estadoDaSessao().viagemId === viagemId);
  const [perguntandoChegada, setPerguntandoChegada] = useState(false);
  const [dialogo, setDialogo] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [perguntandoMotivo, setPerguntandoMotivo] = useState(false);
  const [chegou, setChegou] = useState(false);

  useEffect(() => {
    viagemEmQueChegou().then((id) => setChegou(!!viagemId && id === viagemId));
  }, [viagemId, euCompartilho]);

  const buscar = useCallback(async () => {
    if (!viagemId) return;
    try {
      setEstado(await buscarEstado(viagemId));
    } catch {
      setEstado(null);
    }
  }, [viagemId]);

  useEffect(() => {
    if (!ligado || !emFoco || !viagemId) return;
    buscar();
    const intervalo = setInterval(buscar, RELER_ESTADO_MS);
    return () => clearInterval(intervalo);
  }, [ligado, emFoco, viagemId, buscar]);

  // Quem para por ter chegado ao destino é avisado, para saber que o envio terminou.
  const compartilhavaAntes = useRef(euCompartilho);
  useEffect(
    () =>
      escutarCompartilhamento((atual) => {
        const agora = !!viagemId && atual.viagemId === viagemId;
        setEuCompartilho(agora);
        setPerguntandoChegada(agora && atual.perguntando);
        if (compartilhavaAntes.current && !agora && motivoDaParada() === 'chegada') {
          toast.info('Chegamos ao seu destino. Paramos de compartilhar a sua localização.');
        }
        if (compartilhavaAntes.current && !agora && motivoDaParada() === 'longe') {
          toast.warning('Paramos de compartilhar: a sua localização está longe da rota do ônibus.');
        }
        compartilhavaAntes.current = agora;
      }),
    [viagemId, toast],
  );

  if (!ligado || !viagemId || !estado || !estado.ativa) return null;
  if (!estado.pode_compartilhar && !euCompartilho) return null;
  if (chegou && !euCompartilho) return null;

  const total = estado.compartilhando ?? 0;
  const aviso = euCompartilho ? '' : avisoSemCompartilhamento(estado);

  const comecar = async () => {
    setDialogo(false);
    setOcupado(true);
    try {
      const resultado = await iniciarCompartilhamento(viagemId, estado.destino ?? null);
      if (resultado === 'sem-permissao') toast.warning('Permita o acesso à localização para compartilhar.');
      if (resultado === 'sem-gps') toast.warning('Este aparelho não informa a localização.');
      // Com a economia de bateria ligada, o Android (e mais ainda Xiaomi, Samsung, Motorola) pode
      // parar o envio com o app fechado. Pede na hora, pela janela de um toque do sistema.
      if (resultado === 'ok' && (await bateriaRestringida())) await abrirAjustesDeBateria();
      if (resultado === 'ok') aoComecar?.();
    } finally {
      setOcupado(false);
      buscar();
    }
  };

  const parar = async () => {
    setOcupado(true);
    try {
      await pararCompartilhamento(true);
    } finally {
      setOcupado(false);
      buscar();
    }
    // Para primeiro (a posição deixa de sair) e só depois pergunta por quê.
    setPerguntandoMotivo(true);
  };

  const escolherMotivo = (motivo: 'chegou' | 'desceu_antes' | 'outro') => {
    setPerguntandoMotivo(false);
    registrarAcao('compartilhar_parar', { motivo });
    if (motivo !== 'chegou') return;
    marcarChegada(viagemId);
    setChegou(true);
    toast.success('Que bom que você chegou. Obrigado por compartilhar.');
  };

  const pedir = async () => {
    setOcupado(true);
    try {
      const resultado = mensagemDoPedido(await pedirLocalizacao(viagemId));
      if (resultado.tipo === 'success') toast.success(resultado.texto);
      else toast.info(resultado.texto);
    } catch {
      toast.warning('Não foi possível pedir agora. Tente de novo.');
    } finally {
      setOcupado(false);
    }
  };

  const textoPessoas =
    total === 1 ? '1 pessoa está compartilhando.' : `${total} pessoas estão compartilhando.`;
  const dica =
    Platform.OS === 'web'
      ? 'Deixe esta aba aberta e a tela acesa.'
      : 'Continua funcionando com a tela bloqueada.';
  // O navegador sem Wake Lock (iPhone antigo) deixa a tela apagar e o envio para.
  const navegadorSemTelaAcesa =
    Platform.OS === 'web' && typeof navigator !== 'undefined' && !(navigator as { wakeLock?: unknown }).wakeLock;

  const dialogos = (
    <>
      <FolhaMotivos
        visible={perguntandoMotivo}
        titulo="Por que você parou?"
        resumo="Você já parou de compartilhar."
        onCancelar={() => setPerguntandoMotivo(false)}
        opcoes={[
          { texto: 'Cheguei ao meu destino', icone: IconNames.checkCircle, onPress: () => escolherMotivo('chegou') },
          { texto: 'Desci antes do destino', icone: IconNames.location, onPress: () => escolherMotivo('desceu_antes') },
          { texto: 'Outro motivo', icone: IconNames.bus, onPress: () => escolherMotivo('outro') },
        ]}
      />

      <DialogoConfirmacao
        visible={dialogo}
        titulo="Você está dentro do ônibus?"
        resumo="Só compartilhe se você já estiver dentro do ônibus. A sua localização vai aparecer como a posição do ônibus para os colegas, sem o seu nome. Você pode parar quando quiser, e as posições são apagadas quando a viagem termina."
        onCancelar={() => setDialogo(false)}
        principal={{ texto: 'Estou no ônibus', cor: colors.primary.main, onPress: comecar }}
        secundario={{
          texto: 'Agora não',
          cor: colors.background.default,
          corTexto: colors.text.primary,
          onPress: () => setDialogo(false),
        }}
      />

      <DialogoConfirmacao
        visible={perguntandoChegada}
        titulo="Você chegou ao seu destino?"
        resumo="Se você já desceu, paramos de compartilhar a sua localização. Sem resposta em 1 minuto, paramos sozinhos."
        onCancelar={() => responderChegada(false)}
        principal={{ texto: 'Cheguei, parar de compartilhar', cor: colors.primary.main, onPress: () => responderChegada(true) }}
        secundario={{
          texto: 'Ainda estou no ônibus',
          cor: colors.background.default,
          corTexto: colors.text.primary,
          onPress: () => responderChegada(false),
        }}
      />
    </>
  );

  if (compacto) {
    return (
      <View style={styles.compacto}>
        {euCompartilho ? (
          <TouchableOpacity
            style={[styles.botaoCompacto, styles.botaoCompartilhando]}
            onPress={parar}
            disabled={ocupado}
            accessibilityRole="button"
            accessibilityLabel="Você está compartilhando o ônibus. Toque para parar.">
            {ocupado ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.textoBotao}>Parar de compartilhar</Text>}
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[styles.botaoCompacto, sobreFundoClaro && styles.botaoCompactoAzul]}
            onPress={() => setDialogo(true)}
            disabled={ocupado}
            accessibilityRole="button"
            accessibilityLabel="Estou no ônibus, compartilhar a localização">
            {ocupado ? (
              <ActivityIndicator color={sobreFundoClaro ? '#FFFFFF' : colors.primary.main} />
            ) : (
              <Text style={[styles.textoCompacto, sobreFundoClaro && styles.textoBotao]}>Estou no ônibus, compartilhar</Text>
            )}
          </TouchableOpacity>
        )}
        {dialogos}
      </View>
    );
  }

  return (
    <View style={styles.cartao}>
      <Text style={styles.titulo}>
        {euCompartilho ? 'Você está compartilhando o ônibus' : 'Você está no ônibus?'}
      </Text>
      <Text style={styles.texto}>
        {euCompartilho
          ? `Seus colegas veem o ônibus no mapa, sem o seu nome. ${dica}`
          : 'Compartilhe a sua localização para a turma ver o ônibus no mapa.'}
      </Text>
      {total > 0 ? <Text style={styles.contagem}>{textoPessoas}</Text> : null}
      {aviso ? <Text style={styles.aviso}>{aviso}</Text> : null}
      {euCompartilho && navegadorSemTelaAcesa ? (
        <Text style={styles.aviso}>Este navegador pode apagar a tela e parar o envio. Mantenha a tela ligada.</Text>
      ) : null}

      {euCompartilho ? (
        <TouchableOpacity
          style={[styles.botao, styles.botaoSecundario]}
          onPress={parar}
          disabled={ocupado}
          accessibilityRole="button"
          accessibilityLabel="Parar de compartilhar a localização">
          {ocupado ? <ActivityIndicator color={colors.text.primary} /> : <Text style={styles.textoSecundario}>Parar de compartilhar</Text>}
        </TouchableOpacity>
      ) : (
        <>
          <TouchableOpacity
            style={styles.botao}
            onPress={() => setDialogo(true)}
            disabled={ocupado}
            accessibilityRole="button"
            accessibilityLabel="Compartilhar localização do ônibus">
            {ocupado ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.textoBotao}>Compartilhar localização</Text>}
          </TouchableOpacity>
          {total === 0 ? (
            <TouchableOpacity
              style={[styles.botao, styles.botaoSecundario]}
              onPress={pedir}
              disabled={ocupado}
              accessibilityRole="button"
              accessibilityLabel="Pedir aos colegas que compartilhem a localização">
              <Text style={styles.textoSecundario}>Pedir aos colegas</Text>
            </TouchableOpacity>
          ) : null}
        </>
      )}

      {dialogos}
    </View>
  );
};

const styles = StyleSheet.create({
  cartao: {
    backgroundColor: colors.background.paper,
    borderRadius: borderRadius.lg,
    padding: spacing.base,
    marginBottom: spacing.base,
    borderWidth: 1,
    borderColor: colors.primary.main,
  },
  titulo: { ...textStyles.h4, color: colors.text.primary },
  texto: { ...textStyles.body, color: colors.text.secondary, marginTop: spacing.xs },
  contagem: { ...textStyles.body, color: colors.success.main, marginTop: spacing.xs },
  aviso: { ...textStyles.body, color: colors.warning.main, marginTop: spacing.xs },
  botao: {
    minHeight: 48,
    borderRadius: borderRadius.md,
    backgroundColor: colors.primary.main,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.md,
    paddingHorizontal: spacing.md,
  },
  botaoSecundario: { backgroundColor: colors.background.default },
  compacto: { marginTop: spacing.sm },
  botaoCompacto: {
    minHeight: 52,
    borderRadius: borderRadius.md,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  botaoCompactoAzul: { backgroundColor: colors.primary.main },
  botaoCompartilhando: { backgroundColor: colors.success.main },
  textoCompacto: { color: colors.primary.main, fontSize: 16, fontWeight: '700' },
  textoBotao: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  textoSecundario: { color: colors.text.primary, fontSize: 16, fontWeight: '600' },
});

export default CompartilharLocalizacao;
