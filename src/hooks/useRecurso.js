import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { atualizarRecursos, escutarRecursos, recursoLigado } from '../utils/recursosStore';

const RELER_A_CADA_MS = 5 * 60_000;

// true quando o servidor liga o recurso. Relê ao montar, ao voltar para o app e a cada 5 minutos.
export const useRecurso = nome => {
  const [ligado, setLigado] = useState(recursoLigado(nome));

  useEffect(() => {
    const sincronizar = () => setLigado(recursoLigado(nome));
    const descadastrar = escutarRecursos(sincronizar);
    atualizarRecursos().then(sincronizar);
    const intervalo = setInterval(() => atualizarRecursos(true), RELER_A_CADA_MS);
    const assinatura = AppState.addEventListener('change', estado => {
      if (estado === 'active') atualizarRecursos();
    });
    return () => {
      descadastrar();
      clearInterval(intervalo);
      assinatura.remove();
    };
  }, [nome]);

  return ligado;
};
