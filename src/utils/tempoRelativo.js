// "há 5 min", "há 2 h", "ontem às 22:01", "12/12 às 09:00". Vazio quando não há data.
const doisDigitos = numero => String(numero).padStart(2, '0');

export const tempoRelativo = (iso, agora = new Date()) => {
  if (!iso) return '';
  const quando = new Date(iso);
  const minutos = Math.floor((agora - quando) / 60000);
  if (minutos < 1) return 'agora';
  if (minutos < 60) return `há ${minutos} min`;
  const hora = `${doisDigitos(quando.getHours())}:${doisDigitos(quando.getMinutes())}`;
  if (quando.toDateString() === agora.toDateString()) return `há ${Math.floor(minutos / 60)} h`;
  const ontem = new Date(agora);
  ontem.setDate(ontem.getDate() - 1);
  if (quando.toDateString() === ontem.toDateString()) return `ontem às ${hora}`;
  return `${doisDigitos(quando.getDate())}/${doisDigitos(quando.getMonth() + 1)} às ${hora}`;
};

export const ehHoje = (iso, agora = new Date()) => !!iso && new Date(iso).toDateString() === agora.toDateString();
