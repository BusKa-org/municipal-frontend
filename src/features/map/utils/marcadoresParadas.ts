// Marcadores das paradas da tela do ônibus, montados aqui para o navegador (Leaflet) e o celular
// (WebView) desenharem exatamente o mesmo. Cada marcador sai pronto: posição, HTML, tamanho e popup.
// Sem embarque e destino do aluno, todas as paradas aparecem numeradas. Com eles, as paradas do
// aluno ganham destaque (E e D, com o nome) e as outras somem até pedir para ver todas.
import { COR_DESEMBARQUE, COR_EMBARQUE, pinoEscolhaHtml } from './pinosEscolha';
import { escaparHtml } from './htmlSeguro';
import type { Marcador, NormalizedRoutePoint } from '../types';

const COR_PROXIMA = '#1565C0';
const COR_PARADA = '#90A4AE';
const COR_PASSADA = '#78909C';
const TAMANHO_NORMAL = 22;
const TAMANHO_DESTAQUE = 34;
const LIMITE_NOME_NA_ETIQUETA = 22;

const nomeCurto = (nome: string): string => (nome.length > LIMITE_NOME_NA_ETIQUETA ? `${nome.slice(0, LIMITE_NOME_NA_ETIQUETA - 1)}…` : nome);

const paradaNormalHtml = (numero: number, cor: string, passada: boolean): string =>
  '<div style="width:22px;height:22px;border-radius:50%;display:flex;align-items:center;' +
  'justify-content:center;font:700 12px sans-serif;border:2px solid #fff;' +
  `box-shadow:0 0 4px rgba(0,0,0,.4);background:${cor};color:#fff;opacity:${passada ? 0.6 : 1};">` +
  `${passada ? '✓' : numero}</div>`;

// Há destaque quando o embarque ou o destino do aluno está entre as paradas desenhadas.
export const temDestaque = (
  paradas: NormalizedRoutePoint[],
  embarqueId: string | null,
  destinoId: string | null,
): boolean => {
  for (const parada of paradas) {
    if (parada.id === embarqueId || parada.id === destinoId) return true;
  }
  return false;
};

type Opcoes = {
  proximaParadaId?: string | null;
  embarqueId?: string | null;
  destinoId?: string | null;
  visitadasIds?: string[];
  mostrarTodas?: boolean;
};

export const montarMarcadores = (
  paradas: NormalizedRoutePoint[],
  { proximaParadaId = null, embarqueId = null, destinoId = null, visitadasIds = [], mostrarTodas = false }: Opcoes = {},
): Marcador[] => {
  const destacar = temDestaque(paradas, embarqueId, destinoId);
  const marcadores: Marcador[] = [];
  paradas.forEach((parada, indice) => {
    const numero = indice + 1;
    const nome = parada.apelido || `Parada ${numero}`;
    const id = parada.id ?? '';
    const passada = visitadasIds.includes(id);
    const ehEmbarque = id === embarqueId;
    const ehDestino = !ehEmbarque && id === destinoId;

    if (ehEmbarque || ehDestino) {
      const html = pinoEscolhaHtml({
        rotulo: ehEmbarque ? 'E' : 'D',
        cor: ehEmbarque ? COR_EMBARQUE : COR_DESEMBARQUE,
        anelDourado: false,
        etiqueta: escaparHtml(nomeCurto(nome)),
      });
      marcadores.push({
        id,
        latitude: parada.latitude,
        longitude: parada.longitude,
        html: passada ? `<div style="opacity:.6">${html}</div>` : html,
        tamanho: TAMANHO_DESTAQUE,
        popup: `<b>${ehEmbarque ? 'Seu embarque' : 'Seu desembarque'}:</b> ${escaparHtml(nome)}`,
      });
      return;
    }

    if (destacar && !mostrarTodas) return;
    const cor = id === proximaParadaId ? COR_PROXIMA : COR_PARADA;
    marcadores.push({
      id,
      latitude: parada.latitude,
      longitude: parada.longitude,
      html: paradaNormalHtml(numero, passada ? COR_PASSADA : cor, passada),
      tamanho: TAMANHO_NORMAL,
      popup: `<b>${numero}.</b> ${escaparHtml(nome)}`,
    });
  });
  return marcadores;
};
