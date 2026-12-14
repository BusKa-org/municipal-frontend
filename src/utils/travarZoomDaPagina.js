// Site no celular: a pinça fora do mapa ampliava a página inteira e era difícil desfazer. O Safari
// ignora user-scalable=no, então a tela do mapa barra o gesto enquanto está aberta. No app não há
// document e nada acontece.
export const travarZoomDaPagina = () => {
  if (typeof document === 'undefined' || !document.documentElement) return () => {};
  const raiz = document.documentElement;
  const anterior = raiz.style.touchAction;
  const barrar = evento => evento.preventDefault();
  raiz.style.touchAction = 'pan-x pan-y';
  document.addEventListener('gesturestart', barrar);
  return () => {
    raiz.style.touchAction = anterior;
    document.removeEventListener('gesturestart', barrar);
  };
};
