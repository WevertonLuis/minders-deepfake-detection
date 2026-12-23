import { Ionicons } from '@expo/vector-icons';
import { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ApiError } from '../api/client';
import { Button, Card, ErrorNote, Subtitle, Title } from '../components/ui';
import { useAppStore } from '../store/useAppStore';
import { colors, radius } from '../theme';

const BENEFITS = [
  {
    icon: 'document-text-outline' as const,
    title: 'Relatórios Detalhados de IA',
    description: 'Cada sinal forense com peso, valor medido e explicação técnica.',
  },
  {
    icon: 'radio-outline' as const,
    title: 'Detecção Avançada',
    description: 'Acesso aos modelos treinados de detecção assim que o provedor é ativado.',
  },
  {
    icon: 'flash-outline' as const,
    title: 'Verificação Prioritária',
    description: 'Sua mídia entra na frente na fila de processamento.',
  },
  {
    icon: 'infinite-outline' as const,
    title: 'Verificações Ilimitadas',
    description: 'Sem teto mensal de checagens, em vídeo ou áudio.',
  },
];

export function PremiumScreen() {
  const { user, subscription, refreshSubscription, startTrial, cancelSubscription, signOut } = useAppStore();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      void refreshSubscription();
    }, [refreshSubscription]),
  );

  const isPremium = user?.plan === 'premium';

  async function activate() {
    setError(null);
    setBusy(true);
    try {
      await startTrial();
      Alert.alert('Teste grátis ativado', 'Você tem 7 dias de verificações ilimitadas e relatórios completos.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível ativar o teste.');
    } finally {
      setBusy(false);
    }
  }

  async function cancel() {
    setBusy(true);
    try {
      await cancelSubscription();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível cancelar.');
    } finally {
      setBusy(false);
    }
  }

  const renewal = subscription?.currentPeriodEnd
    ? new Date(subscription.currentPeriodEnd).toLocaleDateString('pt-BR')
    : null;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.crown}>
          <Ionicons name="ribbon" size={28} color={colors.gold} />
        </View>

        <Title>Minders Premium</Title>
        <Subtitle style={styles.subtitle}>Desbloqueie todo o poder da verificação por IA.</Subtitle>

        {BENEFITS.map((benefit) => (
          <View key={benefit.title} style={styles.benefit}>
            <View style={styles.benefitIcon}>
              <Ionicons name={benefit.icon} size={18} color={colors.cyan} />
            </View>
            <View style={styles.benefitBody}>
              <Text style={styles.benefitTitle}>{benefit.title}</Text>
              <Text style={styles.benefitText}>{benefit.description}</Text>
            </View>
          </View>
        ))}

        {error ? <ErrorNote message={error} /> : null}

        {isPremium ? (
          <Card accent={{ background: colors.safeBg, border: `${colors.safe}4D` }} style={styles.activeCard}>
            <Text style={styles.activeTitle}>Premium ativo</Text>
            <Text style={styles.activeText}>
              {subscription?.status === 'trialing' ? 'Teste grátis em andamento' : 'Assinatura ativa'}
              {renewal ? ` · válido até ${renewal}` : ''}. Verificações ilimitadas e relatório técnico liberado em todos
              os resultados.
            </Text>
            <Button label="Voltar ao plano gratuito" variant="ghost" onPress={cancel} loading={busy} style={styles.cancelButton} />
          </Card>
        ) : (
          <Card accent={{ background: colors.surface2, border: `${colors.gold}47` }} style={styles.priceCard}>
            <View style={styles.priceRow}>
              <Text style={styles.priceValue}>R$ {subscription?.priceBRL?.toFixed(2).replace('.', ',') ?? '39,90'}</Text>
              <Text style={styles.pricePeriod}>/mês</Text>
            </View>
            <Text style={styles.priceNote}>Após os 7 dias de teste. Cancele quando quiser.</Text>

            {[
              'Relatórios forenses com pontuação de confiança',
              'Detecção avançada de vídeo e voz',
              'Fila prioritária de processamento',
              'Verificações ilimitadas',
            ].map((item) => (
              <View key={item} style={styles.check}>
                <Ionicons name="checkmark-circle" size={16} color={colors.safe} />
                <Text style={styles.checkLabel}>{item}</Text>
              </View>
            ))}

            <Button
              label="Iniciar Teste Grátis de 7 Dias"
              variant="gold"
              onPress={activate}
              loading={busy}
              style={styles.trialButton}
            />
          </Card>
        )}

        <Text style={styles.legal}>
          Ao iniciar o teste você concorda com os Termos de Uso e a Política de Privacidade. Nesta versão o teste é
          ativado sem cobrança: a integração de pagamento (Mercado Pago) entra como provedor da mesma assinatura, com
          webhook atualizando o status no servidor.
        </Text>

        <View style={styles.account}>
          <Text style={styles.accountLabel}>
            Conectado como {user?.name} · {user?.email}
          </Text>
          <Button label="Sair da conta" icon="log-out-outline" variant="ghost" onPress={signOut} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.ink },
  container: { padding: 20, paddingBottom: 40, gap: 10 },
  crown: {
    width: 58,
    height: 58,
    borderRadius: 18,
    backgroundColor: `${colors.gold}1A`,
    borderWidth: 1,
    borderColor: `${colors.gold}40`,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  subtitle: { marginBottom: 10 },
  benefit: { flexDirection: 'row', gap: 13, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.lineSoft },
  benefitIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: colors.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  benefitBody: { flex: 1 },
  benefitTitle: { color: colors.text, fontSize: 13.8, fontWeight: '700', marginBottom: 3 },
  benefitText: { color: colors.muted, fontSize: 12.4, lineHeight: 18 },
  priceCard: { marginTop: 18, borderRadius: radius.lg, padding: 20 },
  priceRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  priceValue: { color: colors.text, fontSize: 32, fontWeight: '800', letterSpacing: -1 },
  pricePeriod: { color: colors.muted, fontSize: 13.5, paddingBottom: 5 },
  priceNote: { color: colors.muted, fontSize: 12.4, marginTop: 2, marginBottom: 14 },
  check: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 5 },
  checkLabel: { color: '#C7D5E8', fontSize: 12.8, flex: 1 },
  trialButton: { marginTop: 16 },
  activeCard: { marginTop: 18, gap: 8 },
  activeTitle: { color: colors.safe, fontSize: 15, fontWeight: '800' },
  activeText: { color: '#9FE3C8', fontSize: 13, lineHeight: 20 },
  cancelButton: { marginTop: 8, height: 46 },
  legal: { color: colors.dim, fontSize: 10.8, lineHeight: 16, marginTop: 14 },
  account: { marginTop: 22, gap: 10, borderTopWidth: 1, borderTopColor: colors.lineSoft, paddingTop: 18 },
  accountLabel: { color: colors.dim, fontSize: 12, textAlign: 'center' },
});
