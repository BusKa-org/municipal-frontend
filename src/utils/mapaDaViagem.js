// O mini mapa da Home e a tela grande do mapa mostram os mesmos dados: as paradas da rota e a
// posição do ônibus. Cada um guarda o que acabou de buscar e o outro abre com isso, sem esperar a
// rede. Vive no cache de telas (memória, esvaziado no logout) e o dado novo sempre chega por trás.
import { guardarCache, lerCache } from './cacheTela';

// O mini mapa consulta a posição a cada 15 s: com mais de 20 s ela já pode estar velha, e um ônibus
// desenhado no lugar errado é pior que um mapa esperando o sinal. Paradas não têm prazo.
export const POSICAO_VALIDADE_MS = 20_000;

const chaveParadas = (rotaId, sentido) => `paradas:${rotaId}:${sentido || ''}`;
const chavePosicao = viagemId => `posicao-onibus:${viagemId}`;

export const guardarParadas = (rotaId, sentido, lista) => {
  if (rotaId && Array.isArray(lista) && lista.length > 0) guardarCache(chaveParadas(rotaId, sentido), lista);
};

export const lerParadas = (rotaId, sentido) => (rotaId ? lerCache(chaveParadas(rotaId, sentido)) : undefined);

export const guardarPosicaoDoOnibus = (viagemId, posicao, agoraMs = Date.now()) => {
  if (viagemId && posicao) guardarCache(chavePosicao(viagemId), { posicao, em: agoraMs });
};

// Só devolve a posição se foi buscada há pouco; senão null.
export const lerPosicaoRecente = (viagemId, agoraMs = Date.now()) => {
  const guardada = viagemId ? lerCache(chavePosicao(viagemId)) : undefined;
  if (!guardada || agoraMs - guardada.em > POSICAO_VALIDADE_MS) return null;
  return guardada.posicao;
};

// Instituição em que nenhum confirmado embarca nem desce: o ônibus não passa lá, e a parada sai do
// mapa, do trajeto e da previsão.
export const semAsParadas = (pontos, idsForaDoTrajeto) => {
  if (!idsForaDoTrajeto || idsForaDoTrajeto.length === 0) return pontos;
  return pontos.filter(ponto => !idsForaDoTrajeto.includes(ponto.id));
};
