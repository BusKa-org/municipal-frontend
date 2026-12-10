import React from 'react';
import TestRenderer, {act} from 'react-test-renderer';

// O jest do projeto não transforma o react-native: os componentes viram elementos simples que
// guardam as props, e o teste exercita o toque no aviso.
jest.mock('react-native', () => {
  const React = require('react');
  const simples = nome => ({children, ...props}) => React.createElement(nome, props, children);
  return {
    View: simples('View'),
    Text: simples('Text'),
    TouchableOpacity: simples('TouchableOpacity'),
    StyleSheet: {create: x => x},
    Animated: {
      View: simples('AnimatedView'),
      Value: class {
        interpolate() {
          return 0;
        }
      },
      timing: () => ({start: fim => fim && fim()}),
    },
    Platform: {OS: 'android'},
  };
});
jest.mock('../theme', () => {
  const profundo = new Proxy(function () {}, {
    get: (_, chave) => (chave === Symbol.toPrimitive ? () => '#000' : profundo),
  });
  return {borderRadius: profundo, colors: profundo, shadows: profundo, spacing: profundo, textStyles: profundo};
});
jest.mock('./Icon', () => ({__esModule: true, default: () => null, IconNames: new Proxy({}, {get: () => 'x'})}));
jest.mock('../utils/haptico', () => ({haptico: () => {}}));

import {ToastProvider, useToast} from './Toast';

let api = null;
const Captura = () => {
  api = useToast();
  return null;
};

const montar = () => {
  let arvore;
  act(() => {
    arvore = TestRenderer.create(
      <ToastProvider>
        <Captura />
      </ToastProvider>,
    );
  });
  return arvore;
};

test('aviso com onPress é tocável e o toque chama a ação', () => {
  const arvore = montar();
  const acao = jest.fn();
  act(() => api.showToast({message: 'O ônibus já deveria estar chegando', onPress: acao, duration: 0}));

  const toque = arvore.root.findAll(n => n.type === 'TouchableOpacity' && n.props.accessibilityLabel === 'O ônibus já deveria estar chegando');
  expect(toque).toHaveLength(1);
  act(() => toque[0].props.onPress());
  expect(acao).toHaveBeenCalledTimes(1);
});

test('aviso comum continua sem toque na mensagem', () => {
  const arvore = montar();
  act(() => api.info('Presença confirmada!', 0));

  const toque = arvore.root.findAll(n => n.type === 'TouchableOpacity' && n.props.accessibilityLabel === 'Presença confirmada!');
  expect(toque).toHaveLength(0);
});
