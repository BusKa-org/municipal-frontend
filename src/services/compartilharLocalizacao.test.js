const mockDados = {};
jest.mock('../utils/storage', () => ({
  Storage: {
    getItem: jest.fn(async (chave) => (chave in mockDados ? mockDados[chave] : null)),
    setItem: jest.fn(async (chave, valor) => {
      mockDados[chave] = valor;
    }),
    removeItem: jest.fn(async (chave) => {
      delete mockDados[chave];
    }),
  },
}));
jest.mock('../api/client', () => ({
  api: { get: jest.fn(), post: jest.fn(async () => ({ data: {} })), delete: jest.fn(async () => ({})) },
}));
jest.mock('../features/map/hooks/useLocationPermission', () => ({
  requestLocationPermission: jest.fn(async () => true),
}));
jest.mock('../utils/telaAcesa', () => ({ manterTelaAcesa: () => () => {} }));
jest.mock('./servicoViagem', () => ({
  iniciarServicoViagem: jest.fn(async () => 'ok'),
  pararServicoViagem: jest.fn(async () => {}),
}));
jest.mock('@react-native-community/geolocation', () => ({
  __esModule: true,
  default: { watchPosition: jest.fn(() => 1), getCurrentPosition: jest.fn(), clearWatch: jest.fn() },
}));

import { api as mockApi } from '../api/client';
import {
  iniciarCompartilhamento,
  pararCompartilhamento,
  retomarCompartilhamento,
  viagemCompartilhando,
} from './compartilharLocalizacao';

const CHAVE = 'compartilhamento_em_andamento';

afterEach(async () => {
  await pararCompartilhamento(false);
  for (const chave of Object.keys(mockDados)) delete mockDados[chave];
  jest.clearAllMocks();
});

test('grava a sessão ao começar e apaga ao parar', async () => {
  await iniciarCompartilhamento('v1');
  expect(mockDados[CHAVE]).toEqual({ viagemId: 'v1', destino: null });
  await pararCompartilhamento(false);
  expect(mockDados[CHAVE]).toBeUndefined();
});

test('app reaberto retoma o compartilhamento que não foi parado', async () => {
  mockDados[CHAVE] = { viagemId: 'v1', destino: null };
  mockApi.get.mockResolvedValueOnce({ data: { ativa: true, pode_compartilhar: true } });
  await retomarCompartilhamento();
  expect(viagemCompartilhando()).toBe('v1');
});

test('não retoma quando a viagem já não aceita e esquece a sessão', async () => {
  mockDados[CHAVE] = { viagemId: 'v1', destino: null };
  mockApi.get.mockResolvedValueOnce({ data: { ativa: true, pode_compartilhar: false } });
  await retomarCompartilhamento();
  expect(viagemCompartilhando()).toBeNull();
  expect(mockDados[CHAVE]).toBeUndefined();
});

test('sem rede guarda a sessão para a próxima abertura', async () => {
  mockDados[CHAVE] = { viagemId: 'v1', destino: null };
  mockApi.get.mockRejectedValueOnce(new Error('sem rede'));
  await retomarCompartilhamento();
  expect(viagemCompartilhando()).toBeNull();
  expect(mockDados[CHAVE]).toEqual({ viagemId: 'v1', destino: null });
});
