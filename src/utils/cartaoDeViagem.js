import { formatarHora } from './formatarHora';
import { hojeLocal } from './viagemPainel';

const MIN_ANTES_DA_SAIDA = 60;

// "agora" (ônibus rodando), "hoje", "amanha" ou "depois": decide a cor da etiqueta de data.
export const tomDaViagem = (viagem, agora = new Date()) => {
  if (viagem?.status_viagem === 'EM_ANDAMENTO') return 'agora';
  const [ano, mes, dia] = String(viagem?.data || '').split('T')[0].split('-').map(Number);
  const alvo = new Date(ano, mes - 1, dia);
  const hoje = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate());
  const diferenca = Math.round((alvo - hoje) / 86400000);
  if (diferenca <= 0) return 'hoje';
  if (diferenca === 1) return 'amanha';
  return 'depois';
};

// O cartão da home abre direto a tela do ônibus quando há ônibus para acompanhar: viagem de hoje
// em andamento, ou agendada que sai em até 1 hora (ou que já deveria ter saído). Nos outros casos
// (viagem de outro dia, cancelada, finalizada) abre os detalhes.
export const abreTelaDoOnibus = (viagem, agora = new Date()) => {
  if (!viagem) return false;
  const dia = String(viagem.data || '').split('T')[0];
  if (dia !== hojeLocal(agora)) return false;
  if (viagem.status_viagem === 'EM_ANDAMENTO') return true;
  if (viagem.status_viagem !== 'AGENDADA') return false;
  const [h, min] = formatarHora(viagem.horario_inicio || '00:00').split(':').map(Number);
  const minutosDaSaida = h * 60 + min;
  const minutosAgora = agora.getHours() * 60 + agora.getMinutes();
  return minutosDaSaida - minutosAgora <= MIN_ANTES_DA_SAIDA;
};
