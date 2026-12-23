import { Ionicons } from '@expo/vector-icons';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Subtitle } from '../components/ui';
import { colors, radius } from '../theme';

/**
 * Repositório de verificação (item 4 do MVP).
 *
 * São as agências parceiras de checagem de fatos, com link direto para a seção
 * de verificações de cada uma. A curadoria é fixa e auditável — o app não
 * republica a matéria nem afirma que checou nada por conta própria; ele leva o
 * usuário à fonte original, que é quem assina a checagem.
 */
const AGENCIES = [
  {
    name: 'Agência Lupa',
    focus: 'Checagem de declarações, vídeos e correntes de WhatsApp',
    url: 'https://lupa.uol.com.br/',
    icon: 'search' as const,
    tint: colors.cyan,
  },
  {
    name: 'Aos Fatos',
    focus: 'Desinformação política e conteúdo manipulado em redes sociais',
    url: 'https://www.aosfatos.org/',
    icon: 'newspaper-outline' as const,
    tint: colors.blue,
  },
  {
    name: 'AFP Checamos',
    focus: 'Verificação internacional com foco em imagens e vídeos fora de contexto',
    url: 'https://checamos.afp.com/',
    icon: 'globe-outline' as const,
    tint: colors.safe,
  },
  {
    name: 'Projeto Comprova',
    focus: 'Coalizão de veículos brasileiros contra desinformação',
    url: 'https://checamos.projetocomprova.com.br/',
    icon: 'people-outline' as const,
    tint: colors.gold,
  },
  {
    name: 'Agência Brasil',
    focus: 'Conteúdo oficial e coletivas na íntegra, útil para comparar com cortes editados',
    url: 'https://agenciabrasil.ebc.com.br/',
    icon: 'business-outline' as const,
    tint: colors.muted,
  },
];

const GUIDES = [
  'Áudio curto pedindo dinheiro com urgência: ligue para o número antigo antes de transferir.',
  'Celebridade anunciando investimento com retorno garantido: procure o anúncio no perfil oficial.',
  'Vídeo que chega sem fonte em grupo de família: confira se alguma agência acima já checou.',
];

export function NewsScreen() {
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>Onde checar</Text>
        <Subtitle style={styles.subtitle}>
          Agências parceiras de checagem de fatos. Toque para abrir a verificação na fonte original.
        </Subtitle>

        {AGENCIES.map((agency) => (
          <Pressable
            key={agency.name}
            onPress={() => Linking.openURL(agency.url)}
            style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
          >
            <View style={[styles.icon, { backgroundColor: `${agency.tint}1A` }]}>
              <Ionicons name={agency.icon} size={20} color={agency.tint} />
            </View>
            <View style={styles.cardBody}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>{agency.name}</Text>
                <Ionicons name="open-outline" size={15} color={colors.dim} />
              </View>
              <Text style={styles.cardFocus}>{agency.focus}</Text>
              <View style={styles.verified}>
                <Ionicons name="checkmark-circle" size={14} color={colors.safe} />
                <Text style={styles.verifiedLabel}>Agência parceira de checagem</Text>
              </View>
            </View>
          </Pressable>
        ))}

        <Text style={styles.sectionTitle}>Três sinais de alerta</Text>
        {GUIDES.map((guide, index) => (
          <View key={guide} style={styles.guide}>
            <Text style={styles.guideNumber}>{index + 1}</Text>
            <Text style={styles.guideText}>{guide}</Text>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.ink },
  container: { padding: 20, paddingBottom: 40, gap: 10 },
  title: { color: colors.text, fontSize: 20, fontWeight: '800', letterSpacing: -0.4 },
  subtitle: { marginBottom: 8 },
  card: {
    flexDirection: 'row',
    gap: 13,
    padding: 14,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.lineSoft,
    backgroundColor: colors.surface,
  },
  cardPressed: { borderColor: `${colors.cyan}59` },
  icon: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  cardBody: { flex: 1, gap: 5 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardTitle: { color: colors.text, fontSize: 14.5, fontWeight: '700' },
  cardFocus: { color: colors.muted, fontSize: 12.5, lineHeight: 18 },
  verified: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  verifiedLabel: { color: colors.safe, fontSize: 11.5, fontWeight: '600' },
  sectionTitle: { color: colors.text, fontSize: 15, fontWeight: '700', marginTop: 18, marginBottom: 4 },
  guide: { flexDirection: 'row', gap: 11, alignItems: 'flex-start', paddingVertical: 6 },
  guideNumber: {
    color: colors.cyan,
    fontSize: 12,
    fontWeight: '800',
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: `${colors.cyan}1A`,
    textAlign: 'center',
    lineHeight: 20,
  },
  guideText: { color: colors.muted, fontSize: 12.8, lineHeight: 19, flex: 1 },
});
