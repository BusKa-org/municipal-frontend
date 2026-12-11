import {
  LEITURA_VALIDADE_MS,
  avisoSemCompartilhamento,
  corpoDoRelato,
  deveParar,
  devePerguntarSeChegou,
  estaPertoDoDestino,
  leituraDeveSerEnviada,
  proximoContador,
  acaoDoAviso,
  mensagemDoPedido,
} from './colaborativa';

test('erros de viagem e permissão encerram, erro de rede e de servidor não', () => {
  expect(deveParar(400)).toBe(true);
  expect(deveParar(403)).toBe(true);
  expect(deveParar(404)).toBe(true);
  expect(deveParar(500)).toBe(false);
  expect(deveParar(null)).toBe(false);
});

test('leitura velha ou ausente não é enviada', () => {
  expect(leituraDeveSerEnviada(null, 1000)).toBe(false);
  expect(leituraDeveSerEnviada({ em: 1000 }, 1000 + LEITURA_VALIDADE_MS)).toBe(true);
  expect(leituraDeveSerEnviada({ em: 1000 }, 1001 + LEITURA_VALIDADE_MS)).toBe(false);
});

test('o corpo do relato leva só posição e precisão', () => {
  const leitura = { latitude: -7.2, longitude: -35.9, precisao: 12, em: 5 };
  expect(corpoDoRelato(leitura)).toEqual({ latitude: -7.2, longitude: -35.9, precisao: 12 });
});

test('avisa que ninguém compartilha só quando não há ninguém nem sinal recente', () => {
  const base = { ativa: true, compartilhando: 0, eu_compartilhando: false, sinal_ha_segundos: null };
  expect(avisoSemCompartilhamento(base)).toMatch(/Ninguém/);
  expect(avisoSemCompartilhamento({ ...base, compartilhando: 2 })).toBe('');
  expect(avisoSemCompartilhamento({ ...base, eu_compartilhando: true })).toBe('');
  expect(avisoSemCompartilhamento({ ...base, sinal_ha_segundos: 30 })).toBe('');
  expect(avisoSemCompartilhamento({ ...base, sinal_ha_segundos: 300 })).toMatch(/Ninguém/);
  expect(avisoSemCompartilhamento({ ativa: false })).toBe('');
  expect(avisoSemCompartilhamento(null)).toBe('');
});

test('perto do destino só dentro de 80 metros e com destino conhecido', () => {
  const destino = { latitude: -7.2, longitude: -35.9 };
  expect(estaPertoDoDestino({ latitude: -7.2003, longitude: -35.9 }, destino)).toBe(true);
  expect(estaPertoDoDestino({ latitude: -7.2020, longitude: -35.9 }, destino)).toBe(false);
  expect(estaPertoDoDestino({ latitude: -7.2, longitude: -35.9 }, null)).toBe(false);
  expect(estaPertoDoDestino(null, destino)).toBe(false);
});

test('o contador zera quando o ônibus sai de perto do destino', () => {
  expect(proximoContador(1, true)).toBe(2);
  expect(proximoContador(2, false)).toBe(0);
});

test('pergunta se chegou só com 2 envios seguidos perto e fora do silêncio', () => {
  expect(devePerguntarSeChegou({ contador: 1, silenciadoAte: 0, agoraMs: 10 })).toBe(false);
  expect(devePerguntarSeChegou({ contador: 2, silenciadoAte: 0, agoraMs: 10 })).toBe(true);
  expect(devePerguntarSeChegou({ contador: 5, silenciadoAte: 100, agoraMs: 10 })).toBe(false);
  expect(devePerguntarSeChegou({ contador: 5, silenciadoAte: 100, agoraMs: 100 })).toBe(true);
});

describe('mensagemDoPedido', () => {
  it('conta quantos colegas foram avisados', () => {
    expect(mensagemDoPedido({ avisados: 2 })).toEqual({
      tipo: 'success',
      texto: 'Avisamos 2 colega(s) que estão no ônibus.',
    });
  });
  it('explica o pedido recente e a falta de colegas a bordo', () => {
    expect(mensagemDoPedido({ avisados: 0, motivo: 'recente' }).texto).toMatch('Já pedimos');
    expect(mensagemDoPedido({ avisados: 0, motivo: 'encerrada' }).texto).toBe('Esta viagem já terminou.');
    expect(mensagemDoPedido({ avisados: 0, motivo: 'compartilhando' }).texto).toBe(
      'Um colega já está compartilhando. Veja o ônibus no mapa.',
    );
    expect(mensagemDoPedido({ avisados: 0, motivo: 'ninguem_no_onibus' }).texto).toBe(
      'Ainda não há colegas no ônibus para avisar.',
    );
  });
});

describe('acaoDoAviso', () => {
  it('o aviso de previsão abre a viagem e já pede a localização', () => {
    expect(acaoDoAviso({ tipo: 'previsao_onibus', viagem_id: 'v1' })).toEqual({ viagemId: 'v1', pedir: true });
  });
  it('o pedido de um colega só abre a viagem', () => {
    expect(acaoDoAviso({ tipo: 'pedido_localizacao', viagem_id: 'v1' })).toEqual({ viagemId: 'v1', pedir: false });
  });
  it('outros avisos não abrem nada', () => {
    expect(acaoDoAviso({ tipo: 'aviso' , viagem_id: 'v1' })).toBeNull();
    expect(acaoDoAviso(undefined)).toBeNull();
  });
});


describe('quem está longe da rota', () => {
  const { contarLeiturasLonge, devePararPorEstarLonge, LEITURAS_LONGE_PARA_PARAR } = require('./colaborativa');
  const longe = { aceito: false, motivo: 'longe_da_rota' };

  test('conta só as respostas longe_da_rota e zera com qualquer outra', () => {
    expect(contarLeiturasLonge(0, longe)).toBe(1);
    expect(contarLeiturasLonge(1, longe)).toBe(2);
    expect(contarLeiturasLonge(2, { aceito: true })).toBe(0);
    expect(contarLeiturasLonge(2, { aceito: false, motivo: 'precisao' })).toBe(0);
    expect(contarLeiturasLonge(2, undefined)).toBe(0);
  });

  test('para na terceira resposta seguida, não antes', () => {
    expect(LEITURAS_LONGE_PARA_PARAR).toBe(3);
    expect(devePararPorEstarLonge(2)).toBe(false);
    expect(devePararPorEstarLonge(3)).toBe(true);
  });
});
