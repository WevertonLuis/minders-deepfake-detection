import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import { useCallback, useState } from 'react';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api, ApiError } from '../api/client';
import { Button, ErrorNote, Eyebrow, ShieldMark, Subtitle, Title } from '../components/ui';
import type { RootStackParamList } from '../navigation/types';
import { useAppStore } from '../store/useAppStore';
import { colors, radius } from '../theme';

export function HomeScreen() {
  // A Home vive dentro das abas, mas empurra a tela de resultado na pilha de
  // cima — por isso a navegação vem do hook, com o tipo da pilha raiz.
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { user, quota, refreshQuota, refreshHistory } = useAppStore();

  useFocusEffect(
    useCallback(() => {
      void refreshQuota();
    }, [refreshQuota]),
  );

  function handleFailure(err: unknown) {
    if (err instanceof ApiError && err.code === 'QUOTA_EXCEEDED') {
      Alert.alert('Limite do mês atingido', err.message, [
        { text: 'Agora não', style: 'cancel' },
        { text: 'Ver Premium', onPress: () => navigation.navigate('Tabs', { screen: 'Premium' }) },
      ]);
      return;
    }
    setError(err instanceof ApiError ? err.message : 'Não foi possível enviar a mídia.');
  }

  async function start(action: () => Promise<{ id: string }>) {
    setError(null);
    setBusy(true);
    try {
      const created = await action();
      setLink('');
      void refreshQuota();
      void refreshHistory();
      navigation.navigate('Result', { id: created.id });
    } catch (err) {
      handleFailure(err);
    } finally {
      setBusy(false);
    }
  }

  async function paste() {
    const text = await Clipboard.getStringAsync();
    if (text) setLink(text.trim());
  }

  async function pickFile() {
    const picked = await DocumentPicker.getDocumentAsync({
      type: ['video/*', 'audio/*'],
      copyToCacheDirectory: true,
      multiple: false,
    });
    if (picked.canceled || !picked.assets?.length) return;

    const asset = picked.assets[0];
    await start(() =>
      api.verifyFile({
        uri: asset.uri,
        name: asset.name ?? 'midia',
        mimeType: asset.mimeType ?? 'video/mp4',
      }),
    );
  }

  const isPremium = user?.plan === 'premium';
  const remaining = quota?.remaining;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.topbar}>
          <View style={styles.brand}>
            <ShieldMark />
            <Text style={styles.brandName}>Minders</Text>
          </View>
          <View style={[styles.planChip, isPremium && styles.planChipPro]}>
            <Text style={[styles.planChipLabel, isPremium && styles.planChipLabelPro]}>
              {isPremium ? 'Premium' : 'Plano gratuito'}
            </Text>
          </View>
        </View>

        <Title>O que vamos verificar hoje?</Title>
        <Subtitle style={styles.subtitle}>Detecte deepfakes e notícias falsas instantaneamente.</Subtitle>

        <View style={styles.field}>
          <Ionicons name="link-outline" size={18} color={colors.dim} />
          <TextInput
            value={link}
            onChangeText={setLink}
            placeholder="Cole o link do vídeo"
            placeholderTextColor={colors.dim}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            style={styles.input}
          />
          <Pressable onPress={paste} style={styles.pasteButton}>
            <Ionicons name="clipboard-outline" size={14} color={colors.muted} />
            <Text style={styles.pasteLabel}>Colar</Text>
          </Pressable>
        </View>

        <View style={styles.quotaRow}>
          <Text style={styles.quotaLabel}>Verificações grátis no mês</Text>
          <View style={styles.quotaTrack}>
            <View
              style={[
                styles.quotaFill,
                {
                  width: isPremium || !quota?.limit ? '100%' : `${((remaining ?? 0) / quota.limit) * 100}%`,
                },
              ]}
            />
          </View>
          <Text style={styles.quotaValue}>
            {isPremium || !quota?.limit ? 'Ilimitado' : `${remaining ?? 0}/${quota.limit}`}
          </Text>
        </View>

        {error ? <ErrorNote message={error} /> : null}

        <Button
          label="Verificar"
          icon="shield-checkmark"
          loading={busy}
          disabled={link.trim().length < 8}
          onPress={() => start(() => api.verifyLink(link.trim()))}
          style={styles.verifyButton}
        />
        <Button label="Ou faça upload de um arquivo" icon="cloud-upload-outline" variant="ghost" onPress={pickFile} />

        <View style={styles.tip}>
          <Ionicons name="information-circle-outline" size={18} color={colors.cyan} />
          <Text style={styles.tipText}>
            <Text style={styles.tipStrong}>Dica de segurança. </Text>
            Áudio curto de familiar pedindo dinheiro com urgência é hoje o golpe mais comum de clonagem de voz. Antes de
            transferir, ligue para o número antigo.
          </Text>
        </View>

        <Eyebrow>Como funciona</Eyebrow>
        <View style={styles.steps}>
          {[
            { icon: 'cloud-upload-outline' as const, text: 'Você envia o arquivo ou o link da mídia suspeita.' },
            { icon: 'search-outline' as const, text: 'O motor forense analisa metadados, container e sinal de áudio.' },
            { icon: 'ribbon-outline' as const, text: 'Você recebe a Etiqueta de Procedência com o nível de confiança.' },
          ].map((step, index) => (
            <View key={step.icon} style={styles.step}>
              <View style={styles.stepIcon}>
                <Ionicons name={step.icon} size={16} color={colors.cyan} />
              </View>
              <Text style={styles.stepText}>
                <Text style={styles.stepNumber}>{index + 1}. </Text>
                {step.text}
              </Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.ink },
  container: { padding: 20, paddingBottom: 40, gap: 12 },
  topbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  brandName: { color: colors.text, fontSize: 17, fontWeight: '800', letterSpacing: -0.2 },
  planChip: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  planChipPro: { borderColor: `${colors.gold}66`, backgroundColor: `${colors.gold}12` },
  planChipLabel: { color: colors.muted, fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6 },
  planChipLabelPro: { color: colors.gold },
  subtitle: { marginBottom: 10 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 54,
    paddingLeft: 14,
    paddingRight: 6,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
  },
  input: { flex: 1, color: colors.text, fontSize: 14.5 },
  pasteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 38,
    paddingHorizontal: 12,
    borderRadius: 9,
    backgroundColor: colors.surface2,
  },
  pasteLabel: { color: colors.muted, fontSize: 12.5, fontWeight: '700' },
  quotaRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  quotaLabel: { color: colors.muted, fontSize: 12.5 },
  quotaTrack: { flex: 1, height: 5, borderRadius: 3, backgroundColor: colors.surface2, overflow: 'hidden' },
  quotaFill: { height: '100%', backgroundColor: colors.cyan, borderRadius: 3 },
  quotaValue: { color: colors.text, fontSize: 12.5, fontWeight: '700' },
  verifyButton: { marginTop: 8 },
  tip: {
    flexDirection: 'row',
    gap: 11,
    padding: 14,
    borderRadius: radius.md,
    backgroundColor: `${colors.cyan}0D`,
    borderWidth: 1,
    borderColor: `${colors.cyan}2B`,
    marginTop: 12,
    marginBottom: 14,
  },
  tipText: { color: '#B9CBE4', fontSize: 12.8, lineHeight: 19, flex: 1 },
  tipStrong: { color: colors.text, fontWeight: '700' },
  steps: { gap: 10, marginTop: 10 },
  step: { flexDirection: 'row', gap: 11, alignItems: 'center' },
  stepIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: colors.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: { color: colors.muted, fontSize: 13, lineHeight: 19, flex: 1 },
  stepNumber: { color: colors.text, fontWeight: '700' },
});
