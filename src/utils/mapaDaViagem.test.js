import { limparCache } from './cacheTela';
import {
  POSICAO_VALIDADE_MS,
  guardarParadas,
  guardarPosicaoDoOnibus,
  lerParadas,
  lerPosicaoRecente,
} from './mapaDaViagem';

beforeEach(() => limparCache());

describe('paradas', () => {
  test('volta o que foi guardado para a mesma rota e sentido', () => {
    const lista = [{ id: 'a' }, { id: 'b' }];
    guardarParadas('r1', 'IDA', lista);
    expect(lerParadas('r1', 'IDA')).toEqual(lista);
  });

  test('outro sentido ou outra rota não recebe as paradas', () => {
    guardarParadas('r1', 'IDA', [{ id: 'a' }]);
    expect(lerParadas('r1', 'VOLTA')).toBeUndefined();
    expect(lerParadas('r2', 'IDA')).toBeUndefined();
  });

  test('lista vazia não apaga as paradas que já se sabia', () => {
    guardarParadas('r1', 'IDA', [{ id: 'a' }]);
    guardarParadas('r1', 'IDA', []);
    expect(lerParadas('r1', 'IDA')).toEqual([{ id: 'a' }]);
  });

  test('sem rota não devolve nada', () => {
    expect(lerParadas(undefined, 'IDA')).toBeUndefined();
  });
});

describe('posição do ônibus', () => {
  const posicao = { latitude: -7.2, longitude: -35.9 };

  test('recente vale', () => {
    guardarPosicaoDoOnibus('v1', posicao, 1_000);
    expect(lerPosicaoRecente('v1', 1_000 + POSICAO_VALIDADE_MS)).toEqual(posicao);
  });

  test('velha não vale: ônibus no lugar errado é pior que esperar o sinal', () => {
    guardarPosicaoDoOnibus('v1', posicao, 1_000);
    expect(lerPosicaoRecente('v1', 1_000 + POSICAO_VALIDADE_MS + 1)).toBeNull();
  });

  test('viagem diferente não recebe a posição', () => {
    guardarPosicaoDoOnibus('v1', posicao, 1_000);
    expect(lerPosicaoRecente('v2', 1_500)).toBeNull();
  });

  test('sem nada guardado devolve null', () => {
    expect(lerPosicaoRecente('v1')).toBeNull();
  });
});

it('tira do trajeto só as paradas sem aluno', () => {
  const { semAsParadas } = require('./mapaDaViagem');
  const pontos = [{ id: 'a' }, { id: 'b' }];
  expect(semAsParadas(pontos, [])).toBe(pontos);
  expect(semAsParadas(pontos, undefined)).toBe(pontos);
  expect(semAsParadas(pontos, ['b'])).toEqual([{ id: 'a' }]);
});
