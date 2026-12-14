import React, { useRef, useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  Animated,
  StatusBar,
  Image,
} from 'react-native';
import { useAuth } from '../../contexts/AuthContext';
import { Icon, IconNames, AuthBackground, AuthLogo } from '../../components';
import { colors } from '../../theme';
import { Storage, STORAGE_KEYS } from '../../utils/storage';
import { confirmarFormularioDeLogin } from '../../utils/autofill';

type LoginProps = {
  navigation: {
    navigate: (screen: string) => void;
  };
  route?: { params?: { message?: string } };
};

const Login: React.FC<LoginProps> = ({ navigation, route }) => {
  const aviso = route?.params?.message;
  const { login } = useAuth();

  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [emailFocused, setEmailFocused] = useState(false);
  const [senhaFocused, setSenhaFocused] = useState(false);
  const [lembrarMe, setLembrarMe] = useState(true);

  // Depois de sair da conta, o e-mail usado por último volta preenchido (se Lembrar-me estava marcado).
  useEffect(() => {
    let ativo = true;
    Storage.getItem(STORAGE_KEYS.ULTIMO_EMAIL).then((salvo: string | null) => {
      if (ativo && salvo) setEmail((atual) => atual || salvo);
    });
    return () => {
      ativo = false;
    };
  }, []);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const translateAnim = useRef(new Animated.Value(26)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 450,
        useNativeDriver: true,
      }),
      Animated.timing(translateAnim, {
        toValue: 0,
        duration: 450,
        useNativeDriver: true,
      }),
    ]).start();
  }, [fadeAnim, translateAnim]);

  const handleLogin = async () => {
    setErro('');

    if (!email.trim() || !senha.trim()) {
      setErro('Preencha e-mail e senha.');
      return;
    }

    setLoading(true);

    try {
      const result = await login({ email: email.trim(), password: senha }, lembrarMe);

      if (result?.success) {
        confirmarFormularioDeLogin();
      } else {
        setErro(result?.error || 'Credenciais inválidas. Verifique seus dados.');
      }
    } catch (error: any) {
      setErro(error?.message || 'Não foi possível entrar agora. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  const clearError = () => {
    if (erro) setErro('');
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.background.paper} />

      <AuthBackground />

      <KeyboardAvoidingView
        style={styles.kav}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Animated.View
            style={[
              styles.content,
              {
                opacity: fadeAnim,
                transform: [{ translateY: translateAnim }],
              },
            ]}
          >

            <View style={styles.card}>
              <AuthLogo width={250} />

              <View style={styles.form}>
                <View
                  style={[
                    styles.inputWrapper,
                    emailFocused && styles.inputWrapperFocused,
                    !!erro && styles.inputWrapperError,
                  ]}
                >
                  <View style={styles.inputIconBox}>
                    <Icon
                      name={IconNames.email}
                      size="md"
                      color={emailFocused ? colors.primary.main : '#94A3B8'}
                      style={undefined}
                    />
                  </View>

                  <TextInput
                    style={styles.input}
                    placeholder="seu@email.com"
                    accessibilityLabel="E-mail"
                    placeholderTextColor="#94A3B8"
                    value={email}
                    onChangeText={(text) => {
                      setEmail(text);
                      clearError();
                    }}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="username"
                    textContentType="username"
                    importantForAutofill="yes"
                    onFocus={() => setEmailFocused(true)}
                    onBlur={() => setEmailFocused(false)}
                    testID="email-input"
                  />
                </View>

                <View
                  style={[
                    styles.inputWrapper,
                    styles.passwordWrapper,
                    senhaFocused && styles.inputWrapperFocused,
                    !!erro && styles.inputWrapperError,
                  ]}
                >
                  <View style={styles.inputIconBox}>
                    <Icon
                      name={IconNames.lock}
                      size="md"
                      color={senhaFocused ? colors.primary.main : '#94A3B8'}
                      style={undefined}
                    />
                  </View>

                  <TextInput
                    style={styles.input}
                    placeholder="Sua senha"
                    accessibilityLabel="Senha"
                    placeholderTextColor="#94A3B8"
                    value={senha}
                    onChangeText={(text) => {
                      setSenha(text);
                      clearError();
                    }}
                    secureTextEntry={!mostrarSenha}
                    autoCapitalize="none"
                    autoComplete="current-password"
                    textContentType="password"
                    importantForAutofill="yes"
                    onFocus={() => setSenhaFocused(true)}
                    onBlur={() => setSenhaFocused(false)}
                    testID="password-input"
                  />

                  <TouchableOpacity
                    onPress={() => setMostrarSenha((prev) => !prev)}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    <Icon
                      name={mostrarSenha ? IconNames.visibilityOff : IconNames.visibility}
                      size="md"
                      color="#94A3B8"
                      style={undefined}
                    />
                  </TouchableOpacity>
                </View>

                {aviso && !erro ? (
                  <View style={styles.avisoBox}>
                    <Icon name={IconNames.info} size="sm" color="#1D4ED8" style={undefined} />
                    <Text style={styles.avisoText}>{aviso}</Text>
                  </View>
                ) : null}

                {erro ? (
                  <View style={styles.errorBox}>
                    <Icon
                      name={IconNames.warning}
                      size="sm"
                      color="#DC2626"
                      style={undefined}
                    />
                    <Text style={styles.errorText}>
                      {erro}
                      {/incorret|credenciais/i.test(erro) ? ' Ainda não criou a sua conta? Use o botão Recebi um convite, abaixo.' : ''}
                    </Text>
                  </View>
                ) : null}

                <View style={styles.actionsRow}>
                  <TouchableOpacity
                    style={styles.rememberRow}
                    activeOpacity={0.8}
                    onPress={() => setLembrarMe((prev) => !prev)}
                  >
                    <View style={[styles.checkBox, lembrarMe && styles.checkBoxActive]}>
                      {lembrarMe ? (
                        <Icon
                          name={IconNames.check}
                          size="sm"
                          color="#FFFFFF"
                          style={undefined}
                        />
                      ) : null}
                    </View>
                    <Text style={styles.rememberText}>Lembrar-me</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => navigation.navigate('RecuperarSenha')}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.forgotText}>Esqueceu sua senha?</Text>
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  style={[styles.loginButton, loading && styles.loginButtonDisabled]}
                  onPress={handleLogin}
                  disabled={loading}
                  activeOpacity={0.9}
                  testID="login-button"
                >
                  {loading ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <View style={styles.loginButtonContent}>
                      <Text style={styles.loginArrow}>→</Text>
                      <Text style={styles.loginButtonText}>Entrar</Text>
                    </View>
                  )}
                </TouchableOpacity>
              </View>

              <View style={styles.footerCard}>
                <TouchableOpacity
                  style={styles.conviteBotao}
                  onPress={() => navigation.navigate('ConvitePin')}
                  accessibilityRole="button"
                  accessibilityLabel="Recebi um convite"
                >
                  <Icon name={IconNames.email} size="sm" color={colors.primary.main} style={undefined} />
                  <Text style={styles.conviteTexto}>Recebi um convite</Text>
                </TouchableOpacity>
                <Text style={styles.footerText}>
                  Ainda não tem uma conta?{' '}
                  <Text
                    style={styles.footerLink}
                    onPress={() => navigation.navigate('CriarConta')}
                  >
                    Cadastre-se
                  </Text>
                </Text>
              </View>
            </View>

          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background.default,
  },
  kav: {
    flex: 1,
  },
  topHero: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 300,
    backgroundColor: '#0D5BCF',
  },
  topHeroCircleLeft: {
    position: 'absolute',
    top: 60,
    left: -80,
    width: 280,
    height: 180,
    borderRadius: 140,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  topHeroCircleRight: {
    position: 'absolute',
    top: -10,
    right: -100,
    width: 360,
    height: 220,
    borderRadius: 180,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  yellowWave: {
    position: 'absolute',
    top: 250,
    left: -40,
    right: -40,
    height: 90,
    backgroundColor: '#F4B400',
    borderTopLeftRadius: 120,
    borderTopRightRadius: 120,
    transform: [{ rotate: '-4deg' }],
  },
  whiteCurve: {
    position: 'absolute',
    top: 225,
    left: -60,
    right: -60,
    height: 180,
    backgroundColor: '#EEF3FB',
    borderTopLeftRadius: 180,
    borderTopRightRadius: 180,
  },
  cloudOne: {
    position: 'absolute',
    bottom: 120,
    left: -40,
    width: 180,
    height: 70,
    borderRadius: 40,
    backgroundColor: 'rgba(255,255,255,0.35)',
  },
  cloudTwo: {
    position: 'absolute',
    bottom: 70,
    right: -30,
    width: 220,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255,255,255,0.28)',
  },
  cloudThree: {
    position: 'absolute',
    bottom: 20,
    left: 40,
    width: 260,
    height: 72,
    borderRadius: 40,
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 24,
  },
  content: {
    alignItems: 'center',
  },

  logoContainer: {
    width: '100%',
    alignItems: 'center',
    marginTop: 4,
    marginBottom: 14,
  },
  logoImage: {
    width: 310,
    height: 245,
  },
  card: {
    width: '100%',
  },
  form: {
    marginTop: 8,
  },
  passwordWrapper: {
    marginTop: 16,
  },
  inputWrapper: {
    minHeight: 58,
    borderWidth: 1,
    borderColor: '#D9E2EF',
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  inputWrapperFocused: {
    borderColor: colors.primary.main,
    backgroundColor: '#FFFFFF',
  },
  inputWrapperError: {
    borderColor: '#FCA5A5',
  },
  inputIconBox: {
    width: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 6,
  },
  input: {
    flex: 1,
    height: '100%',
    color: '#0F172A',
    fontSize: 16,
  },
  conviteBotao: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48, borderRadius: 12, borderWidth: 1.5, borderColor: '#156EF2', alignSelf: 'stretch', marginBottom: 10 },
  conviteTexto: { color: '#156EF2', fontSize: 15, fontWeight: '700' },
  errorBox: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  avisoBox: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  avisoText: {
    marginLeft: 8,
    color: '#1E40AF',
    fontSize: 14,
    flex: 1,
  },
  errorText: {
    marginLeft: 8,
    color: '#B91C1C',
    fontSize: 14,
    flex: 1,
  },
  actionsRow: {
    marginTop: 16,
    marginBottom: 22,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  rememberRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  checkBox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  checkBoxActive: {
    backgroundColor: colors.accent.main,
    borderColor: colors.accent.main,
  },
  rememberText: {
    fontSize: 15,
    color: '#475569',
  },
  forgotText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.primary.main,
  },
  loginButton: {
    height: 58,
    borderRadius: 14,
    backgroundColor: colors.primary.main,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.primary.main,
    shadowOpacity: 0.26,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 18,
    elevation: 5,
  },
  loginButtonDisabled: {
    opacity: 0.75,
  },
  loginButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  loginArrow: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '800',
    marginRight: 10,
    marginTop: -2,
  },
  loginButtonText: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '800',
  },
  footerCard: {
    marginTop: 24,
  },
  footerText: {
    textAlign: 'center',
    color: '#64748B',
    fontSize: 16,
  },
  footerLink: {
    color: colors.primary.main,
    fontWeight: '800',
  },
  featuresCard: {
    width: '100%',
    marginTop: 18,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    paddingVertical: 18,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'stretch',
    justifyContent: 'space-between',
    shadowColor: '#0F172A',
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 10 },
    shadowRadius: 18,
    elevation: 4,
  },
  featureItem: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 6,
  },
  featureDivider: {
    width: 1,
    backgroundColor: '#E5E7EB',
    marginVertical: 8,
  },
  featureIconCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 12,
    elevation: 3,
    marginBottom: 10,
  },
  featureTextWrap: {
    alignItems: 'center',
  },
  featureTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#1E293B',
    textAlign: 'center',
  },
  featureSubtitle: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 2,
    lineHeight: 17,
  },
});

export default Login;