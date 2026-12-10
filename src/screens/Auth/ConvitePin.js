import React, {useState} from 'react';
import {ActivityIndicator, Text, TextInput, View} from 'react-native';
import {Icon, IconNames} from '../../components';
import Tappable from '../../components/Tappable';
import {colors, spacing} from '../../theme';
import {conviteService} from '../../services/conviteService';
import {PIN_TAMANHO, emailPareceValido, interpretarErroConvite} from '../../utils/convite';
import ConviteShell, {ConviteEncerrado, styles} from './ConviteShell';

const pinStyle = {
  textAlign: 'center',
  fontFamily: 'Inter-Bold',
  fontSize: 28,
  letterSpacing: 10,
  height: 64,
};

// Dois jeitos de chegar: pelo link do e-mail (token na rota, só pede o PIN) ou pelo app, em
// "Recebi um convite" (sem token: pede o e-mail e o PIN). Os dois levam à mesma tela de cadastro.
const ConvitePin = ({navigation, route}) => {
  const params = (route && route.params) || {};
  const token = params.token || '';
  const peloCodigo = !token;

  const [email, setEmail] = useState(params.email || '');
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [aviso, setAviso] = useState('');
  const [encerrado, setEncerrado] = useState('');
  const [focused, setFocused] = useState('');

  const irParaLogin = () => navigation.navigate('Login');

  const confirmar = async digitos => {
    if (loading) return;
    if (peloCodigo && !emailPareceValido(email)) {
      setAviso('Digite o e-mail que recebeu o convite.');
      return;
    }
    setAviso('');
    setLoading(true);
    try {
      const emailLimpo = email.trim().toLowerCase();
      const dados = peloCodigo
        ? await conviteService.validarPorCodigo(emailLimpo, digitos)
        : await conviteService.validar(token, digitos);
      navigation.navigate('CompletarCadastro', {
        token: peloCodigo ? undefined : token,
        email: peloCodigo ? emailLimpo : undefined,
        pin: digitos,
        convite: dados.convite,
        termos: dados.termos,
      });
    } catch (erro) {
      const resultado = interpretarErroConvite(erro);
      if (resultado.tipo === 'invalido' || resultado.tipo === 'bloqueado') {
        setEncerrado(resultado.texto);
      } else {
        setAviso(resultado.texto);
        setPin('');
      }
    } finally {
      setLoading(false);
    }
  };

  const aoDigitar = texto => {
    const digitos = texto.replace(/\D/g, '').slice(0, PIN_TAMANHO);
    setPin(digitos);
    if (aviso) setAviso('');
    // Envia sozinho ao completar, como os códigos de verificação dos apps grandes.
    if (digitos.length === PIN_TAMANHO && (!peloCodigo || emailPareceValido(email))) {
      confirmar(digitos);
    }
  };

  if (encerrado) {
    return (
      <ConviteShell>
        <ConviteEncerrado texto={encerrado} onLogin={irParaLogin} />
      </ConviteShell>
    );
  }

  const completo = pin.length === PIN_TAMANHO && (!peloCodigo || emailPareceValido(email));

  return (
    <ConviteShell>
      <Text style={styles.title}>{peloCodigo ? 'Recebi um convite' : 'Confirme seu convite'}</Text>
      <Text style={styles.subtitle}>
        {peloCodigo
          ? 'Digite o e-mail que recebeu o convite e o código (PIN) de 6 dígitos que veio nele.'
          : 'Digite o PIN de 6 dígitos que chegou no mesmo e-mail do convite.'}
      </Text>

      {peloCodigo ? (
        <>
          <Text style={styles.label}>E-mail</Text>
          <View style={[styles.inputWrapper, focused === 'email' && styles.inputWrapperFocused]}>
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={texto => {
                setEmail(texto);
                if (aviso) setAviso('');
              }}
              onFocus={() => setFocused('email')}
              onBlur={() => setFocused('')}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
              placeholder="seu@email.com"
              placeholderTextColor={colors.neutral[300]}
              autoFocus={!params.email}
              editable={!loading}
              accessibilityLabel="E-mail do convite"
            />
          </View>
        </>
      ) : null}

      <Text style={[styles.label, peloCodigo && {marginTop: spacing.md}]}>PIN</Text>
      <View
        style={[
          styles.inputWrapper,
          focused === 'pin' && styles.inputWrapperFocused,
          !!aviso && styles.inputWrapperError,
        ]}>
        <TextInput
          style={[styles.input, pinStyle]}
          value={pin}
          onChangeText={aoDigitar}
          onFocus={() => setFocused('pin')}
          onBlur={() => setFocused('')}
          keyboardType="number-pad"
          inputMode="numeric"
          maxLength={PIN_TAMANHO}
          placeholder="000000"
          placeholderTextColor={colors.neutral[300]}
          autoFocus={!peloCodigo || !!params.email}
          autoComplete="one-time-code"
          textContentType="oneTimeCode"
          editable={!loading}
          accessibilityLabel="PIN do convite"
        />
      </View>

      {aviso ? (
        <View style={styles.errorContainer}>
          <Icon name={IconNames.warning} size="sm" color={colors.error.main} />
          <Text style={styles.errorText}>{aviso}</Text>
        </View>
      ) : null}

      <Tappable
        style={[styles.primaryButton, (!completo || loading) && styles.primaryButtonDisabled]}
        onPress={() => confirmar(pin)}
        disabled={!completo || loading}>
        {loading ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text style={styles.primaryButtonText}>Continuar</Text>
        )}
      </Tappable>
    </ConviteShell>
  );
};

export default ConvitePin;
