/**
 * Botão de feedback, janela de envio e aviso beta. Uma única instância, montada
 * por App.tsx só com usuário logado.
 */
import React, { useEffect, useState, useSyncExternalStore } from 'react';
import FeedbackAcesso from './FeedbackAcesso';
import BetaNoticeModal from './BetaNoticeModal';
import { useAuth } from '../contexts/AuthContext';
import { Storage } from '../utils/storage';
import { betaNoticeKey, shouldShowBetaNotice } from '../utils/feedback';
import { useRecurso } from '../hooks/useRecurso';
import { BETA_TESTER, LOCALIZACAO_COLABORATIVA } from '../utils/recursosStore';
import { assinarRotaAtual, lerRotaAtual } from '../navigation/rotaAtual';

// Telas de acompanhamento, de quem não está testando o app: sem botão nem aviso de beta-tester.
const SEM_FEEDBACK = ['PainelDemo'];

const FeedbackLayer = () => {
  const { user } = useAuth();
  const [noticeVisible, setNoticeVisible] = useState(false);
  // O servidor liga e desliga o beta-tester (botão e aviso) sem publicar versão nova.
  const betaLigado = useRecurso(BETA_TESTER);
  const comPosicaoDoOnibus = useRecurso(LOCALIZACAO_COLABORATIVA);

  const userId = user?.id;
  const rota = useSyncExternalStore(assinarRotaAtual, lerRotaAtual);

  useEffect(() => {
    if (!userId) return;
    let cancelado = false;
    const verificar = async () => {
      let guardado = null;
      try {
        guardado = await Storage.getItem(betaNoticeKey(userId));
      } catch (e) {
        guardado = null; // storage falhou: mostra o aviso de novo
      }
      if (!cancelado) setNoticeVisible(shouldShowBetaNotice(guardado));
    };
    verificar();
    return () => {
      cancelado = true;
    };
  }, [userId]);

  const handleConfirmarAviso = async () => {
    setNoticeVisible(false);
    try {
      await Storage.setItem(betaNoticeKey(userId), '1');
    } catch (e) {
      // sem storage o aviso volta no próximo login
    }
  };

  if (!betaLigado || SEM_FEEDBACK.includes(rota)) return null;

  return (
    <>
      <FeedbackAcesso />
      <BetaNoticeModal
        visible={noticeVisible}
        onConfirm={handleConfirmarAviso}
        comPosicaoDoOnibus={comPosicaoDoOnibus}
      />
    </>
  );
};

export default FeedbackLayer;
