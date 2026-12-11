import { montarMarcadores, temDestaque } from './marcadoresParadas';

const paradas = [
  { id: 'a', latitude: 1, longitude: 2, apelido: 'Galante' },
  { id: 'b', latitude: 3, longitude: 4, apelido: 'Facisa' },
  { id: 'c', latitude: 5, longitude: 6, apelido: 'UFCG' },
  { id: 'd', latitude: 7, longitude: 8, apelido: '<img onerror=alert(1)>' },
];
const ids = marcadores => marcadores.map(m => m.id);

describe('sem embarque e destino', () => {
  test('todas as paradas aparecem numeradas', () => {
    const marcadores = montarMarcadores(paradas, {});
    expect(ids(marcadores)).toEqual(['a', 'b', 'c', 'd']);
    expect(marcadores[1].html).toContain('>2</div>');
  });

  test('a próxima parada fica azul e as outras cinza', () => {
    const marcadores = montarMarcadores(paradas, { proximaParadaId: 'b' });
    expect(marcadores[1].html).toContain('#1565C0');
    expect(marcadores[0].html).toContain('#90A4AE');
  });
});

describe('com embarque e destino', () => {
  const opcoes = { embarqueId: 'a', destinoId: 'c' };

  test('só as paradas do aluno aparecem, com E e D e o nome', () => {
    const marcadores = montarMarcadores(paradas, opcoes);
    expect(ids(marcadores)).toEqual(['a', 'c']);
    expect(marcadores[0].html).toContain('>E<');
    expect(marcadores[0].html).toContain('Galante');
    expect(marcadores[1].html).toContain('>D<');
    expect(marcadores[0].popup).toContain('Seu embarque');
    expect(marcadores[1].popup).toContain('Seu desembarque');
  });

  test('ver todas traz as outras paradas numeradas sem perder o destaque', () => {
    const marcadores = montarMarcadores(paradas, { ...opcoes, mostrarTodas: true });
    expect(ids(marcadores)).toEqual(['a', 'b', 'c', 'd']);
    expect(marcadores[0].html).toContain('>E<');
    expect(marcadores[1].html).toContain('>2</div>');
  });

  test('a próxima parada que não é do aluno fica escondida', () => {
    expect(ids(montarMarcadores(paradas, { ...opcoes, proximaParadaId: 'b' }))).toEqual(['a', 'c']);
  });

  test('embarque e destino no mesmo ponto desenham um marcador só, de embarque', () => {
    const marcadores = montarMarcadores(paradas, { embarqueId: 'a', destinoId: 'a' });
    expect(ids(marcadores)).toEqual(['a']);
    expect(marcadores[0].html).toContain('>E<');
  });

  test('ids que não estão na rota não escondem nada', () => {
    expect(temDestaque(paradas, 'zz', 'yy')).toBe(false);
    expect(ids(montarMarcadores(paradas, { embarqueId: 'zz', destinoId: 'yy' }))).toEqual(['a', 'b', 'c', 'd']);
  });
});

describe('paradas já passadas', () => {
  test('ficam com visto e esmaecidas, no destaque e nas comuns', () => {
    const marcadores = montarMarcadores(paradas, { embarqueId: 'a', destinoId: 'c', mostrarTodas: true, visitadasIds: ['a', 'b'] });
    expect(marcadores[0].html).toContain('opacity:.6');
    expect(marcadores[1].html).toContain('✓');
    expect(marcadores[2].html).not.toContain('✓');
  });
});

test('nome vindo da API é escapado no popup e na etiqueta', () => {
  const marcadores = montarMarcadores(paradas, { embarqueId: 'd', destinoId: 'a' });
  const doNomeMalicioso = marcadores.find(m => m.id === 'd');
  expect(doNomeMalicioso.popup).not.toContain('<img');
  expect(doNomeMalicioso.html).not.toContain('<img');
  expect(doNomeMalicioso.popup).toContain('&lt;img');
});

test('nome longo é encurtado na etiqueta, mas inteiro no popup', () => {
  const longa = [{ id: 'x', latitude: 1, longitude: 1, apelido: 'Porteira de Pedra (Em frente a Barraca do Paulo)' }];
  const [marcador] = montarMarcadores(longa, { embarqueId: 'x' });
  expect(marcador.html).toContain('Porteira de Pedra (Em…');
  expect(marcador.popup).toContain('Barraca do Paulo');
});
