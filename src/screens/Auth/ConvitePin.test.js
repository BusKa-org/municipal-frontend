import React from 'react';
import TestRenderer, {act} from 'react-test-renderer';

// O jest do projeto não transforma o react-native: os componentes viram elementos simples que
// guardam as props, e o teste exercita a lógica da tela (digitar, validar, navegar).
jest.mock('react-native', () => {
  const React = require('react');
  const simples = nome => ({children, ...props}) => React.createElement(nome, props, children);
  return {
    View: simples('View'),
    Text: simples('Text'),
    TextInput: simples('TextInput'),
    ActivityIndicator: simples('ActivityIndicator'),
    StyleSheet: {create: x => x},
    Platform: {OS: 'android'},
  };
});
jest.mock('../../theme', () => {
  const profundo = new Proxy(function () {}, {
    get: (_, chave) => (chave === Symbol.toPrimitive ? () => '#000' : profundo),
  });
  return {colors: profundo, spacing: profundo};
});
jest.mock('../../components', () => ({Icon: () => null, IconNames: {warning: 'warning'}}));
jest.mock('../../components/Tappable', () => {
  const React = require('react');
  return ({children, ...props}) => React.createElement('Tappable', props, children);
});
jest.mock('./ConviteShell', () => {
  const React = require('react');
  return {
    __esModule: true,
    default: ({children}) => React.createElement('Shell', null, children),
    ConviteEncerrado: ({texto}) => React.createElement('Encerrado', {texto}),
    styles: new Proxy({}, {get: () => ({})}),
  };
});
jest.mock('../../services/conviteService', () => ({
  conviteService: {
    validar: jest.fn(async () => ({convite: {nome: 'Ana'}, termos: {}})),
    validarPorCodigo: jest.fn(async () => ({convite: {nome: 'Ana'}, termos: {}})),
  },
}));

import {conviteService} from '../../services/conviteService';
import ConvitePin from './ConvitePin';

const montar = params => {
  const navigation = {navigate: jest.fn()};
  let arvore;
  act(() => {
    arvore = TestRenderer.create(<ConvitePin navigation={navigation} route={{params}} />);
  });
  return {arvore, navigation};
};

const campo = (arvore, rotulo) =>
  arvore.root.find(n => n.type === 'TextInput' && n.props.accessibilityLabel === rotulo);

afterEach(() => jest.clearAllMocks());

test('pelo app pede e-mail e PIN e segue para o cadastro com o e-mail', async () => {
  const {arvore, navigation} = montar({});
  act(() => campo(arvore, 'E-mail do convite').props.onChangeText(' Ana@Exemplo.com '));
  await act(async () => campo(arvore, 'PIN do convite').props.onChangeText('482913'));

  expect(conviteService.validarPorCodigo).toHaveBeenCalledWith('ana@exemplo.com', '482913');
  expect(navigation.navigate).toHaveBeenCalledWith(
    'CompletarCadastro',
    expect.objectContaining({email: 'ana@exemplo.com', pin: '482913', token: undefined}),
  );
});

test('pelo link pede só o PIN e usa o token', async () => {
  const {arvore, navigation} = montar({token: 'abc'});
  expect(arvore.root.findAll(n => n.props.accessibilityLabel === 'E-mail do convite')).toHaveLength(0);

  await act(async () => campo(arvore, 'PIN do convite').props.onChangeText('482913'));

  expect(conviteService.validar).toHaveBeenCalledWith('abc', '482913');
  expect(navigation.navigate).toHaveBeenCalledWith(
    'CompletarCadastro',
    expect.objectContaining({token: 'abc', email: undefined}),
  );
});

test('sem e-mail o PIN completo não envia', async () => {
  const {arvore} = montar({});
  await act(async () => campo(arvore, 'PIN do convite').props.onChangeText('482913'));
  expect(conviteService.validarPorCodigo).not.toHaveBeenCalled();
});

test('e-mail vindo do Cadastre-se já aparece preenchido', () => {
  const {arvore} = montar({email: 'ana@exemplo.com'});
  expect(campo(arvore, 'E-mail do convite').props.value).toBe('ana@exemplo.com');
});
