import React from 'react';
import TestRenderer from 'react-test-renderer';

jest.mock('react-native', () => {
  const React = require('react');
  const simples = nome => ({children, ...props}) => React.createElement(nome, props, children);
  return {
    View: simples('View'),
    Text: simples('Text'),
    TouchableOpacity: simples('TouchableOpacity'),
    ActivityIndicator: simples('ActivityIndicator'),
    StyleSheet: {create: x => x, absoluteFillObject: {}, flatten: x => Object.assign({}, ...[].concat(x).flat(5).filter(Boolean))},
    Platform: {OS: 'android'},
  };
});
jest.mock('../theme', () => {
  const profundo = new Proxy(function () {}, {
    get: (_, chave) => (chave === Symbol.toPrimitive ? () => '#000' : profundo),
  });
  return {colors: profundo, spacing: profundo, textStyles: profundo};
});
jest.mock('./ModalApp', () => ({__esModule: true, default: ({children}) => children}));

import DialogoConfirmacao from './DialogoConfirmacao';

const alturaDosBotoes = props => {
  const arvore = TestRenderer.create(
    <DialogoConfirmacao
      visible
      titulo="Cancelar presença?"
      onCancelar={() => {}}
      principal={{texto: 'Manter presença', cor: 'green', onPress: () => {}}}
      secundario={{texto: 'Sim, cancelar', cor: 'red', onPress: () => {}}}
      {...props}
    />,
  );
  const botoes = arvore.root.findAll(
    no => no.type === 'TouchableOpacity' && no.props.accessibilityLabel && no.props.accessibilityLabel !== 'Cancelar',
  );
  return botoes.map(b => {
    const estilo = [].concat(b.props.style).flat(5).filter(Boolean);
    let altura = 0;
    for (const parte of estilo) {
      if (parte.minHeight) altura = parte.minHeight;
    }
    return altura;
  });
};

describe('DialogoConfirmacao', () => {
  test('por padrão o primeiro botão é maior que o segundo', () => {
    const [primeiro, segundo] = alturaDosBotoes({});
    expect(primeiro).toBeGreaterThan(segundo);
  });

  test('com botoesIguais os dois têm a mesma altura', () => {
    const [primeiro, segundo] = alturaDosBotoes({botoesIguais: true});
    expect(primeiro).toBe(segundo);
  });
});
