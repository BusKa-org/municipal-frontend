import { abreTelaDoOnibus, tomDaViagem } from './cartaoDeViagem';
import { proximasViagensDoPainel } from './proximaViagemPainel';

const agora = new Date(2026, 11, 10, 21, 0); // 10/12/2026 21:00
const v = (id, data, hora, status = 'AGENDADA') => ({ id, data, horario_inicio: hora, status_viagem: status });

describe('tomDaViagem', () => {
  test('em andamento é agora, o resto depende do dia', () => {
    expect(tomDaViagem(v('a', '2026-12-10', '20:00:00', 'EM_ANDAMENTO'), agora)).toBe('agora');
    expect(tomDaViagem(v('b', '2026-12-10', '22:00:00'), agora)).toBe('hoje');
    expect(tomDaViagem(v('c', '2026-12-11', '05:00:00'), agora)).toBe('amanha');
    expect(tomDaViagem(v('d', '2026-12-14', '05:00:00'), agora)).toBe('depois');
  });
});

describe('abreTelaDoOnibus', () => {
  test('em andamento hoje abre a tela do ônibus', () => {
    expect(abreTelaDoOnibus(v('a', '2026-12-10', '20:00:00', 'EM_ANDAMENTO'), agora)).toBe(true);
  });
  test('agendada de hoje que sai em até 1 hora ou já passou abre a tela do ônibus', () => {
    expect(abreTelaDoOnibus(v('a', '2026-12-10', '21:30:00'), agora)).toBe(true);
    expect(abreTelaDoOnibus(v('b', '2026-12-10', '22:00:00'), agora)).toBe(true);
    expect(abreTelaDoOnibus(v('c', '2026-12-10', '20:40:00'), agora)).toBe(true);
  });
  test('agendada de hoje que sai daqui a mais de 1 hora abre os detalhes', () => {
    expect(abreTelaDoOnibus(v('a', '2026-12-10', '22:01:00'), agora)).toBe(false);
  });
  test('viagem de outro dia, cancelada ou finalizada abre os detalhes', () => {
    expect(abreTelaDoOnibus(v('a', '2026-12-11', '05:00:00'), agora)).toBe(false);
    expect(abreTelaDoOnibus(v('b', '2026-12-10', '21:10:00', 'CANCELADA'), agora)).toBe(false);
    expect(abreTelaDoOnibus(v('c', '2026-12-10', '21:10:00', 'FINALIZADA'), agora)).toBe(false);
    expect(abreTelaDoOnibus(null, agora)).toBe(false);
  });
});

describe('proximasViagensDoPainel', () => {
  const lista = [
    v('hoje22', '2026-12-10', '22:00:00'),
    v('amanha05', '2026-12-11', '05:00:00'),
    v('amanha12', '2026-12-11', '12:00:00'),
    v('amanha17', '2026-12-11', '17:00:00'),
    v('ontem', '2026-12-09', '17:00:00'),
  ];

  test('traz a próxima e as seguintes, em ordem, no máximo 3', () => {
    expect(proximasViagensDoPainel(lista, agora).map(x => x.id)).toEqual(['hoje22', 'amanha05', 'amanha12']);
  });

  test('às 21h, com a de hoje já feita, começa na das 5h de amanhã', () => {
    const sem = lista.filter(x => x.id !== 'hoje22');
    expect(proximasViagensDoPainel(sem, agora).map(x => x.id)).toEqual(['amanha05', 'amanha12', 'amanha17']);
  });

  test('sem viagens futuras devolve lista vazia', () => {
    expect(proximasViagensDoPainel([v('x', '2026-12-09', '10:00:00')], agora)).toEqual([]);
  });
});
