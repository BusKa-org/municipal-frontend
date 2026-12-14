import { ehHoje, tempoRelativo } from './tempoRelativo';

const agora = new Date(2026, 11, 14, 16, 0);
const atras = minutos => new Date(agora - minutos * 60000).toISOString();

it('diz há quanto tempo foi', () => {
  expect(tempoRelativo(null, agora)).toBe('');
  expect(tempoRelativo(atras(0), agora)).toBe('agora');
  expect(tempoRelativo(atras(5), agora)).toBe('há 5 min');
  expect(tempoRelativo(atras(150), agora)).toBe('há 2 h');
  expect(tempoRelativo(new Date(2026, 11, 13, 22, 1).toISOString(), agora)).toBe('ontem às 22:01');
  expect(tempoRelativo(new Date(2026, 11, 10, 9, 0).toISOString(), agora)).toBe('10/12 às 09:00');
});

it('reconhece o que é de hoje', () => {
  expect(ehHoje(atras(60), agora)).toBe(true);
  expect(ehHoje(atras(60 * 24), agora)).toBe(false);
  expect(ehHoje(null, agora)).toBe(false);
});
