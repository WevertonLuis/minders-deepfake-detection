import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { api, API_URL } from '../api/client';
import { Button, ErrorNote, ShieldMark, Subtitle, Title } from '../components/ui';
import { useAppStore } from '../store/useAppStore';
import { colors, radius } from '../theme';

type Mode = 'signin' | 'signup';

export function SignInScreen() {
  const [mode, setMode] = useState<Mode>('signup');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);

  const { signIn, signUp, error, clearError } = useAppStore();

  // Mostrar logo de cara se a API está de pé evita a dúvida mais comum na
  // primeira execução: "o app travou" quando na verdade o servidor não subiu.
  useEffect(() => {
    let active = true;
    api
      .health()
      .then(() => active && setApiOnline(true))
      .catch(() => active && setApiOnline(false));
    return () => {
      active = false;
    };
  }, []);

  async function submit() {
    clearError();
    setSubmitting(true);
    try {
      if (mode === 'signin') await signIn(email, password);
      else await signUp(email, name, password);
    } catch {
      /* o erro já está no estado global */
    } finally {
      setSubmitting(false);
    }
  }

  const canSubmit =
    email.includes('@') && password.length >= 8 && (mode === 'signin' || name.trim().length >= 2);

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.brand}>
          <ShieldMark size={30} />
          <Text style={styles.brandName}>Minders</Text>
        </View>

        <Title style={styles.title}>Verifique antes de acreditar.</Title>
        <Subtitle style={styles.subtitle}>
          Detecte deepfakes e mídias manipuladas em segundos. Crie sua conta para começar.
        </Subtitle>

        <View style={styles.switcher}>
          {(['signup', 'signin'] as Mode[]).map((option) => (
            <Pressable
              key={option}
              onPress={() => {
                setMode(option);
                clearError();
              }}
              style={[styles.switcherItem, mode === option && styles.switcherItemActive]}
            >
              <Text style={[styles.switcherLabel, mode === option && styles.switcherLabelActive]}>
                {option === 'signup' ? 'Criar conta' : 'Entrar'}
              </Text>
            </Pressable>
          ))}
        </View>

        {mode === 'signup' ? (
          <Field icon="person-outline" placeholder="Seu nome" value={name} onChangeText={setName} autoCapitalize="words" />
        ) : null}

        <Field
          icon="mail-outline"
          placeholder="E-mail"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
        />
        <Field
          icon="lock-closed-outline"
          placeholder="Senha (mínimo 8 caracteres)"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
        />

        {error ? <ErrorNote message={error} /> : null}

        <Button
          label={mode === 'signup' ? 'Criar conta' : 'Entrar'}
          onPress={submit}
          loading={submitting}
          disabled={!canSubmit}
          style={styles.submit}
        />

        <View style={styles.serverRow}>
          <View
            style={[
              styles.dot,
              { backgroundColor: apiOnline === null ? colors.dim : apiOnline ? colors.safe : colors.danger },
            ]}
          />
          <Text style={styles.serverText}>
            {apiOnline === null ? 'Procurando o servidor…' : apiOnline ? 'Servidor conectado' : 'Servidor fora do ar'}
            {'  ·  '}
            {API_URL}
          </Text>
        </View>
        {apiOnline === false ? (
          <Text style={styles.serverHint}>
            Rode a API com "npm run start:dev" na pasta backend. Em celular físico, defina EXPO_PUBLIC_API_URL com o IP da
            sua máquina na mesma rede Wi-Fi.
          </Text>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Field({
  icon,
  ...props
}: { icon: keyof typeof Ionicons.glyphMap } & React.ComponentProps<typeof TextInput>) {
  return (
    <View style={styles.field}>
      <Ionicons name={icon} size={18} color={colors.dim} />
      <TextInput
        {...props}
        placeholderTextColor={colors.dim}
        style={styles.input}
        autoCorrect={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.ink },
  container: {
    padding: 24,
    paddingTop: 72,
    paddingBottom: 48,
    gap: 12,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 20 },
  brandName: { color: colors.text, fontSize: 21, fontWeight: '800', letterSpacing: -0.3 },
  title: { marginBottom: 6 },
  subtitle: { marginBottom: 18 },
  switcher: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 4,
    marginBottom: 6,
  },
  switcherItem: { flex: 1, paddingVertical: 10, borderRadius: radius.sm, alignItems: 'center' },
  switcherItemActive: { backgroundColor: colors.surface2 },
  switcherLabel: { color: colors.muted, fontSize: 14, fontWeight: '600' },
  switcherLabelActive: { color: colors.cyan },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 54,
    paddingHorizontal: 14,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
  },
  input: { flex: 1, color: colors.text, fontSize: 15 },
  submit: { marginTop: 8 },
  serverRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 20 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  serverText: { color: colors.dim, fontSize: 11.5, flex: 1 },
  serverHint: { color: colors.dim, fontSize: 11.5, lineHeight: 17 },
});
