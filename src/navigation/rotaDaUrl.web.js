import {interpretarUrl} from './interpretarUrl';

export const lerRotaDaUrl = () => {
  if (typeof window === 'undefined') return null;
  return interpretarUrl(window.location.pathname, window.location.search);
};

// Sem isso o refresh repetiria o link já usado.
export const limparUrl = () => {
  if (typeof window === 'undefined') return;
  // O endereço do painel do gestor fica: recarregar a página volta para ele.
  if (window.location.pathname === '/painel') return;
  window.history.replaceState(null, '', '/');
};
