/**
 * Modal do app: igual ao Modal do React Native, mais o botão de feedback por cima
 * (só com usuário logado, FEEDBACK_ENABLED ligado e a chave beta_tester ligada no servidor). Sem o botão aqui ele ficaria
 * escondido atrás de toda janela, folha e tela cheia.
 */
import React from 'react';
import { Modal } from 'react-native';
import FeedbackAcesso from './FeedbackAcesso';
import { FEEDBACK_ENABLED } from '../config/feedback';
import { useAuth } from '../contexts/AuthContext';
import { useRecursoLido } from '../hooks/useRecurso';
import { BETA_TESTER } from '../utils/recursosStore';

const ModalApp = ({ children, ...props }) => {
  const { isAuthenticated } = useAuth();
  const betaLigado = useRecursoLido(BETA_TESTER);
  const comFeedback = FEEDBACK_ENABLED && isAuthenticated && betaLigado;
  return (
    <Modal {...props}>
      {children}
      {comFeedback && props.visible ? <FeedbackAcesso /> : null}
    </Modal>
  );
};

export default ModalApp;
