jest.mock('../navigation/currentRoute', () => ({
  navigationRef: { isReady: jest.fn(() => true), navigate: jest.fn() },
}));
jest.mock('./alunoService', () => ({
  alunoService: {
    listarViagens: jest.fn(async () => [{ id: 'v1', rota_id: 'r1' }]),
    listarMinhasRotas: jest.fn(async () => ({ items: [{ id: 'r1', nome: 'Galante' }] })),
  },
}));
jest.mock('./compartilharLocalizacao', () => ({
  pedirLocalizacao: jest.fn(async () => ({ avisados: 2 })),
}));

import { navigationRef as mockNavegacao } from '../navigation/currentRoute';
import { abrirViagemDoAviso } from './abrirViagemDoAviso';
import { pedirLocalizacao } from './compartilharLocalizacao';

const toast = () => ({ success: jest.fn(), info: jest.fn(), warning: jest.fn() });

afterEach(() => jest.clearAllMocks());

test('toque na previsão abre a viagem e pede aos colegas', async () => {
  const t = toast();
  await abrirViagemDoAviso({ data: { tipo: 'previsao_onibus', viagem_id: 'v1' } }, t);
  expect(t.warning).not.toHaveBeenCalled();
  expect(mockNavegacao.navigate).toHaveBeenCalledWith('DetalheViagem', {
    rota: { id: 'r1', nome: 'Galante' },
    viagem: { id: 'v1', rota_id: 'r1' },
  });
  expect(pedirLocalizacao).toHaveBeenCalledWith('v1');
  expect(t.success).toHaveBeenCalledWith('Avisamos 2 colega(s) que estão no ônibus.');
});

test('toque no pedido de um colega só abre a viagem', async () => {
  await abrirViagemDoAviso({ data: { tipo: 'pedido_localizacao', viagem_id: 'v1' } }, toast());
  expect(mockNavegacao.navigate).toHaveBeenCalledTimes(1);
  expect(pedirLocalizacao).not.toHaveBeenCalled();
});

test('outros avisos não fazem nada', async () => {
  await abrirViagemDoAviso({ data: { tipo: 'lembrete' } }, toast());
  expect(mockNavegacao.navigate).not.toHaveBeenCalled();
});

test('o mesmo aviso tocado duas vezes só pede uma vez', async () => {
  const aviso = { messageId: 'm-1', data: { tipo: 'previsao_onibus', viagem_id: 'v1' } };
  await abrirViagemDoAviso(aviso, toast());
  await abrirViagemDoAviso(aviso, toast());
  expect(pedirLocalizacao).toHaveBeenCalledTimes(1);
});
