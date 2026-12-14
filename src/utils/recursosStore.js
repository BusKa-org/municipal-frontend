// Chaves de recursos que o servidor liga e desliga (a demo da localização colaborativa, por exemplo).
// Guarda a última leitura para as telas perguntarem na hora, sem esperar a rede. Sem leitura
// nenhuma o recurso vale desligado: o app só mostra o que tem certeza de que pode.
import { buscarRecursos } from '../services/recursosService';

export const LOCALIZACAO_COLABORATIVA = 'localizacao_colaborativa';
// Botão amarelo de feedback e aviso de beta-tester: parte da demo.
export const BETA_TESTER = 'beta_tester';
// Entrada do painel de acompanhamento na área do gestor.
export const PAINEL_DEMO = 'painel_demo';
export const VALIDADE_MS = 60_000;

let valores = {};
let lidoEm = 0;
let emAndamento = null;
const ouvintes = new Set();

export const recursoLigado = nome => valores[nome] === true;

export const escutarRecursos = ouvinte => {
  ouvintes.add(ouvinte);
  return () => {
    ouvintes.delete(ouvinte);
  };
};

// Só valores true ou false entram: o resto da resposta é ignorado.
const soBooleanos = resposta => {
  const limpos = {};
  for (const nome of Object.keys(resposta || {})) {
    if (typeof resposta[nome] === 'boolean') limpos[nome] = resposta[nome];
  }
  return limpos;
};

// Relê do servidor se a última leitura é velha (ou com forcar). Falha de rede mantém o que já se sabia.
export const atualizarRecursos = async (forcar = false, agora = Date.now()) => {
  if (!forcar && agora - lidoEm < VALIDADE_MS) return;
  if (emAndamento) return emAndamento;
  emAndamento = (async () => {
    try {
      const novos = soBooleanos(await buscarRecursos());
      const mudou = JSON.stringify(novos) !== JSON.stringify(valores);
      valores = novos;
      lidoEm = Date.now();
      if (mudou) ouvintes.forEach(ouvinte => ouvinte());
    } catch {
      // sem rede ou sem login: fica com a leitura anterior (ou desligado, se não houve nenhuma)
    } finally {
      emAndamento = null;
    }
  })();
  return emAndamento;
};

// Para testes.
export const limparRecursos = () => {
  valores = {};
  lidoEm = 0;
  emAndamento = null;
};
