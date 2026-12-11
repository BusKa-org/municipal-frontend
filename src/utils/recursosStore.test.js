jest.mock('../services/recursosService', () => ({ buscarRecursos: jest.fn() }));

import { buscarRecursos } from '../services/recursosService';
import {
  LOCALIZACAO_COLABORATIVA,
  VALIDADE_MS,
  atualizarRecursos,
  escutarRecursos,
  limparRecursos,
  recursoLigado,
} from './recursosStore';

beforeEach(() => {
  limparRecursos();
  buscarRecursos.mockReset();
});

test('sem leitura nenhuma o recurso vale desligado', () => {
  expect(recursoLigado(LOCALIZACAO_COLABORATIVA)).toBe(false);
});

test('liga quando o servidor diz true e avisa os ouvintes', async () => {
  buscarRecursos.mockResolvedValue({ localizacao_colaborativa: true });
  const avisos = jest.fn();
  escutarRecursos(avisos);

  await atualizarRecursos();

  expect(recursoLigado(LOCALIZACAO_COLABORATIVA)).toBe(true);
  expect(avisos).toHaveBeenCalledTimes(1);
});

test('só valores true ou false valem', async () => {
  buscarRecursos.mockResolvedValue({ localizacao_colaborativa: 'sim', outro: 1 });
  await atualizarRecursos();
  expect(recursoLigado(LOCALIZACAO_COLABORATIVA)).toBe(false);
});

test('não pergunta de novo dentro da validade, mas pergunta com forcar', async () => {
  buscarRecursos.mockResolvedValue({ localizacao_colaborativa: true });
  await atualizarRecursos();
  await atualizarRecursos(false, Date.now() + VALIDADE_MS - 1000);
  expect(buscarRecursos).toHaveBeenCalledTimes(1);

  await atualizarRecursos(true);
  expect(buscarRecursos).toHaveBeenCalledTimes(2);
});

test('o servidor desligando o recurso vale na leitura seguinte', async () => {
  buscarRecursos.mockResolvedValueOnce({ localizacao_colaborativa: true });
  await atualizarRecursos();
  buscarRecursos.mockResolvedValueOnce({ localizacao_colaborativa: false });
  await atualizarRecursos(true);
  expect(recursoLigado(LOCALIZACAO_COLABORATIVA)).toBe(false);
});

test('falha de rede mantém a leitura anterior em vez de desligar', async () => {
  buscarRecursos.mockResolvedValueOnce({ localizacao_colaborativa: true });
  await atualizarRecursos();
  buscarRecursos.mockRejectedValueOnce(new Error('sem rede'));
  await atualizarRecursos(true);
  expect(recursoLigado(LOCALIZACAO_COLABORATIVA)).toBe(true);
});

test('falha de rede sem leitura anterior deixa desligado', async () => {
  buscarRecursos.mockRejectedValueOnce(new Error('sem rede'));
  await atualizarRecursos();
  expect(recursoLigado(LOCALIZACAO_COLABORATIVA)).toBe(false);
});

test('duas leituras ao mesmo tempo viram uma chamada só', async () => {
  buscarRecursos.mockResolvedValue({ localizacao_colaborativa: true });
  await Promise.all([atualizarRecursos(true), atualizarRecursos(true)]);
  expect(buscarRecursos).toHaveBeenCalledTimes(1);
});
