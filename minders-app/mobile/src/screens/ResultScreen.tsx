import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api, Signal, Verification } from '../api/client';
import { Badge, Button, Card, Eyebrow, Meter } from '../components/ui';
import type { RootStackParamList } from '../navigation/types';
import { useAppStore } from '../store/useAppStore';
import { colors, radius, verdictStyle } from '../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Result'>;

/** Módulos exibidos durante a espera — espelham o que a API roda de fato. */
const MODULES = [
  'Lendo a estrutura do arquivo',
  'Conferindo metadados de origem',
  'Comparando assinatura de software',
  'Medindo o sinal de áudio',
  'Emitindo a Etiqueta de Procedência',
];

export function ResultScreen({ route, navigation }: Props) {
  const { id } = route.params;
  const [verification, setVerification] = useState<Verification | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);

  const { user, refreshHistory } = useAppStore();
  const isPremium = user?.plan === 'premium';

  // Polling: a análise é assíncrona, então a tela pergunta pelo resultado até
  // a fila terminar. É o mesmo contrato que um push notification substituiria.
  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout>;

    async function poll() {
      try {
        const data = await api.verification(id);
        if (!active) return;
        setVerification(data);
        if (data.status === 'done' || data.status === 'failed') {
          void refreshHistory();
          return;
        }
        timer = setTimeout(poll, 700);
      } catch (error) {
        if (active) setFailure(error instanceof Error ? error.message : 'Falha ao buscar o resultado.');
      }
    }

    void poll();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [id, refreshHistory]);

  const processing = !verification || verification.status === 'queued' || verification.status === 'processing';

  async function share() {
    const result = verification?.result;
    if (!result) return;
    const style = verdictStyle(result.verdict);
    await Share.share({
      message:
        `Minders — Etiqueta de Procedência: ${style.label.toUpperCase()} ` +
        `(${result.score}% de indício de manipulação, confiança ${result.confidence}%) ` +
        `· "${verification?.title}"`,
    });
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} style={styles.back} accessibilityLabel="Voltar">
          <Ionicons name="chevron-back" size={20} color={colors.text} />
        </Pressable>
        <Text style={styles.headerTitle}>Resultado da Verificação</Text>
      </View>

      {processing ? (
        <Scanning title={verification?.title} />
      ) : (
        <ScrollView contentContainerStyle={styles.container}>
          {failure || verification?.status === 'failed' ? (
            <Card accent={{ background: colors.dangerBg, border: `${colors.danger}59` }}>
              <Text style={styles.failTitle}>Não deu para concluir a análise</Text>
              <Text style={styles.failText}>{failure ?? verification?.error}</Text>
            </Card>
          ) : null}

          {verification?.result ? (
            <ResultBody
              verification={verification}
              isPremium={isPremium}
              onOpenReport={() => setReportOpen(true)}
              onShare={share}
              onGoPremium={() => navigation.navigate('Tabs', { screen: 'Premium' })}
            />
          ) : null}
        </ScrollView>
      )}

      <ReportModal
        visible={reportOpen}
        onClose={() => setReportOpen(false)}
        verification={verification}
      />
    </SafeAreaView>
  );
}

/* ---------------- estado de análise ---------------- */

function Scanning({ title }: { title?: string }) {
  const sweep = useRef(new Animated.Value(0)).current;
  const [step, setStep] = useState(0);

  useEffect(() => {
    const animation = Animated.loop(
      Animated.timing(sweep, { toValue: 1, duration: 1500, easing: Easing.linear, useNativeDriver: true }),
    );
    animation.start();
    const interval = setInterval(() => setStep((current) => Math.min(current + 1, MODULES.length)), 420);
    return () => {
      animation.stop();
      clearInterval(interval);
    };
  }, [sweep]);

  const translateY = sweep.interpolate({ inputRange: [0, 1], outputRange: [-60, 150] });

  return (
    <View style={styles.scanning}>
      <View style={styles.scanWindow}>
        <Animated.View style={[styles.sweep, { transform: [{ translateY }] }]} />
        <Ionicons name="pulse" size={38} color={`${colors.cyan}99`} />
      </View>
      <Text style={styles.scanTitle}>{title ?? 'Analisando a mídia'}</Text>
      <Text style={styles.scanSubtitle}>Isso leva poucos segundos.</Text>

      <View style={styles.modules}>
        {MODULES.map((module, index) => {
          const done = index < step;
          return (
            <View key={module} style={styles.module}>
              <View style={[styles.moduleDot, done && styles.moduleDotDone]}>
                {done ? <Ionicons name="checkmark" size={11} color={colors.cyan} /> : null}
              </View>
              <Text style={[styles.moduleLabel, done && styles.moduleLabelDone]}>{module}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

/* ---------------- resultado ---------------- */

function ResultBody({
  verification,
  isPremium,
  onOpenReport,
  onShare,
  onGoPremium,
}: {
  verification: Verification;
  isPremium: boolean;
  onOpenReport: () => void;
  onShare: () => void;
  onGoPremium: () => void;
}) {
  const result = verification.result!;
  const style = verdictStyle(result.verdict);
  const media = result.media;

  return (
    <>
      <Card style={styles.mediaCard}>
        <View style={[styles.thumb, { backgroundColor: `${style.color}1A` }]}>
          <Ionicons name={verification.kind === 'audio' ? 'musical-notes' : 'videocam'} size={24} color={style.color} />
        </View>
        <View style={styles.mediaMeta}>
          <Text style={styles.mediaTitle} numberOfLines={2}>
            {verification.title}
          </Text>
          <Text style={styles.mediaSub}>
            {[
              media?.format?.toUpperCase(),
              media?.durationSec ? `${media.durationSec.toFixed(1)}s` : null,
              media ? `${(media.sizeBytes / 1024).toFixed(0)} KB` : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        </View>
      </Card>

      <Card accent={{ background: style.background, border: `${style.color}59` }} style={styles.verdictCard}>
        <View style={[styles.verdictIcon, { backgroundColor: `${style.color}24` }]}>
          <Ionicons name={style.icon} size={24} color={style.color} />
        </View>
        <Text style={[styles.verdictTitle, { color: style.softColor }]}>{style.label}</Text>
        <Text style={styles.verdictText}>{result.summary}</Text>

        <View style={styles.scoreRow}>
          <View style={styles.scoreItem}>
            <Text style={styles.scoreLabel}>Indício de manipulação</Text>
            <Text style={[styles.scoreValue, { color: style.softColor }]}>{result.score}%</Text>
            <Meter value={result.score} color={style.color} />
          </View>
          <View style={styles.scoreItem}>
            <Text style={styles.scoreLabel}>Confiança da análise</Text>
            <Text style={styles.scoreValueMuted}>{result.confidence}%</Text>
            <Meter value={result.confidence} color={colors.cyan} />
          </View>
        </View>
      </Card>

      {result.risk ? (
        <Card accent={{ background: colors.warnBg, border: `${colors.warn}4D` }} style={styles.riskCard}>
          <Ionicons name="alert-circle" size={20} color={colors.warn} />
          <View style={styles.riskBody}>
            <Text style={styles.riskTitle}>Risco de {result.risk.label}</Text>
            <Text style={styles.riskText}>{result.risk.text}</Text>
          </View>
        </Card>
      ) : null}

      <Card style={styles.premiumCard}>
        <View style={styles.premiumHeader}>
          <Ionicons name={isPremium ? 'document-text' : 'lock-closed'} size={17} color={colors.gold} />
          <Text style={styles.premiumEyebrow}>{isPremium ? 'Premium ativo' : 'Recurso Premium'}</Text>
        </View>
        <Text style={styles.premiumTitle}>Relatório Técnico Detalhado</Text>
        <Text style={styles.premiumText}>
          {isPremium
            ? 'Veja cada sinal analisado, com peso, valor medido e explicação técnica.'
            : 'Pontuação de cada sinal forense, metadados do arquivo e o peso de cada evidência no resultado.'}
        </Text>
        <Button
          label={isPremium ? 'Abrir relatório' : 'Desbloquear com o Premium'}
          variant="gold"
          onPress={isPremium ? onOpenReport : onGoPremium}
          style={styles.premiumButton}
        />
      </Card>

      <Button label="Compartilhar Resultado" icon="share-outline" variant="ghost" onPress={onShare} />

      <Text style={styles.disclaimer}>{result.disclaimer}</Text>
      <Text style={styles.stamp}>
        Motor {result.engine} {result.engineVersion} · análise em {result.durationMs} ms
        {'\n'}
        {result.trainedModel ? 'Veredito de modelo treinado' : 'Verificação de procedência, não é modelo treinado'}
      </Text>
    </>
  );
}

/* ---------------- laudo técnico ---------------- */

function ReportModal({
  visible,
  onClose,
  verification,
}: {
  visible: boolean;
  onClose: () => void;
  verification: Verification | null;
}) {
  const signals = verification?.result?.signals ?? [];
  const media = verification?.result?.media;

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.modalScrim}>
        <View style={styles.modalSheet}>
          <View style={styles.grab} />
          <ScrollView contentContainerStyle={styles.modalContent}>
            <Text style={styles.modalTitle}>Relatório Técnico Detalhado</Text>
            <Text style={styles.modalLede}>{verification?.title}</Text>

            {media ? (
              <View style={styles.kv}>
                {[
                  ['Veredito', verification?.result?.verdict ?? '—'],
                  ['Indício de manipulação', `${verification?.result?.score}%`],
                  ['Confiança', `${verification?.result?.confidence}%`],
                  ['Formato', media.format],
                  ['Faixas', media.tracks.join(', ') || '—'],
                  ['Duração', media.durationSec ? `${media.durationSec.toFixed(2)} s` : '—'],
                  ['Tamanho', `${media.sizeBytes} bytes`],
                  ['SHA-256', media.sha256.slice(0, 32)],
                ].map(([label, value]) => (
                  <View key={label} style={styles.kvRow}>
                    <Text style={styles.kvKey}>{label}</Text>
                    <Text style={styles.kvValue} numberOfLines={1}>
                      {value}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}

            <Eyebrow>Sinais analisados</Eyebrow>
            <View style={styles.signalList}>
              {signals.map((signal) => (
                <SignalRow key={signal.id} signal={signal} />
              ))}
            </View>

            <Text style={styles.modalLegal}>
              Documento gerado automaticamente. A pontuação expressa indício estatístico de manipulação e não constitui
              perícia judicial.
            </Text>

            <Button label="Fechar" variant="ghost" onPress={onClose} />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

function SignalRow({ signal }: { signal: Signal }) {
  const percentage = Math.round(signal.suspicion * 100);
  const color = !signal.evaluated ? colors.dim : percentage >= 60 ? colors.danger : percentage >= 30 ? colors.warn : colors.safe;

  return (
    <View style={styles.signal}>
      <View style={styles.signalHeader}>
        <Text style={styles.signalLabel}>{signal.label}</Text>
        <Badge label={signal.evaluated ? `${percentage}%` : 'não medido'} color={color} />
      </View>
      <Meter value={signal.evaluated ? percentage : 0} color={color} />
      <Text style={styles.signalTechnical}>{signal.technical}</Text>
      <Text style={styles.signalValue}>
        Valor observado: {signal.value} · peso {signal.weight}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.ink },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingVertical: 12 },
  back: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { color: colors.text, fontSize: 16.5, fontWeight: '700' },
  container: { padding: 20, paddingTop: 4, paddingBottom: 40, gap: 12 },

  scanning: { flex: 1, padding: 30, justifyContent: 'center' },
  scanWindow: {
    height: 150,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  sweep: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 60,
    backgroundColor: `${colors.cyan}26`,
    borderBottomWidth: 1,
    borderBottomColor: colors.cyan,
  },
  scanTitle: { color: colors.text, fontSize: 17, fontWeight: '700', marginTop: 24, textAlign: 'center' },
  scanSubtitle: { color: colors.muted, fontSize: 13, marginTop: 4, marginBottom: 24, textAlign: 'center' },
  modules: { gap: 10 },
  module: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  moduleDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moduleDotDone: { borderColor: colors.cyan, backgroundColor: `${colors.cyan}26` },
  moduleLabel: { color: colors.dim, fontSize: 13 },
  moduleLabelDone: { color: colors.text },

  mediaCard: { flexDirection: 'row', alignItems: 'center', gap: 13, padding: 12 },
  thumb: { width: 60, height: 52, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  mediaMeta: { flex: 1 },
  mediaTitle: { color: colors.text, fontSize: 14, fontWeight: '700', marginBottom: 3 },
  mediaSub: { color: colors.dim, fontSize: 11.5 },

  verdictCard: { padding: 20, borderRadius: radius.lg },
  verdictIcon: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  verdictTitle: { fontSize: 20, fontWeight: '800', marginBottom: 8, letterSpacing: -0.3 },
  verdictText: { color: '#CBD8EA', fontSize: 13.6, lineHeight: 21 },
  scoreRow: { flexDirection: 'row', gap: 16, marginTop: 18, paddingTop: 14, borderTopWidth: 1, borderTopColor: '#FFFFFF17' },
  scoreItem: { flex: 1, gap: 5 },
  scoreLabel: { color: colors.muted, fontSize: 11.5 },
  scoreValue: { fontSize: 19, fontWeight: '800' },
  scoreValueMuted: { color: colors.text, fontSize: 19, fontWeight: '800' },

  riskCard: { flexDirection: 'row', gap: 12 },
  riskBody: { flex: 1 },
  riskTitle: { color: colors.warn, fontSize: 14, fontWeight: '700', marginBottom: 4 },
  riskText: { color: '#D8CBA8', fontSize: 12.8, lineHeight: 19 },

  premiumCard: { gap: 6 },
  premiumHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  premiumEyebrow: { color: colors.gold, fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1.1 },
  premiumTitle: { color: colors.text, fontSize: 15, fontWeight: '700' },
  premiumText: { color: colors.muted, fontSize: 12.8, lineHeight: 19 },
  premiumButton: { marginTop: 10, height: 46 },

  disclaimer: { color: colors.dim, fontSize: 11.5, lineHeight: 17, marginTop: 6 },
  stamp: { color: colors.dim, fontSize: 11, lineHeight: 17, textAlign: 'center', marginTop: 2 },

  failTitle: { color: colors.dangerSoft, fontSize: 15, fontWeight: '700', marginBottom: 6 },
  failText: { color: '#CBD8EA', fontSize: 13, lineHeight: 19 },

  modalScrim: { flex: 1, backgroundColor: '#03060DB8', justifyContent: 'flex-end' },
  modalSheet: {
    maxHeight: '88%',
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderColor: colors.line,
    paddingTop: 10,
  },
  grab: { width: 40, height: 4, borderRadius: 2, backgroundColor: colors.line, alignSelf: 'center', marginBottom: 14 },
  modalContent: { padding: 20, paddingTop: 0, gap: 12 },
  modalTitle: { color: colors.text, fontSize: 18, fontWeight: '800' },
  modalLede: { color: colors.muted, fontSize: 13 },
  kv: { borderWidth: 1, borderColor: colors.lineSoft, borderRadius: radius.sm, overflow: 'hidden' },
  kvRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: colors.lineSoft,
  },
  kvKey: { color: colors.dim, fontSize: 11.5 },
  kvValue: { color: colors.text, fontSize: 11.5, flexShrink: 1, textAlign: 'right' },
  signalList: { gap: 16 },
  signal: { gap: 6 },
  signalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  signalLabel: { color: colors.text, fontSize: 13, fontWeight: '700', flex: 1 },
  signalTechnical: { color: colors.muted, fontSize: 11.8, lineHeight: 17 },
  signalValue: { color: colors.dim, fontSize: 11 },
  modalLegal: { color: colors.dim, fontSize: 10.8, lineHeight: 16 },
});
