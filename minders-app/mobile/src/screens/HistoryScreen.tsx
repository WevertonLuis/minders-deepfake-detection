import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Verification } from '../api/client';
import { Badge, EmptyState } from '../components/ui';
import type { RootStackParamList } from '../navigation/types';
import { useAppStore } from '../store/useAppStore';
import { colors, radius, verdictStyle } from '../theme';

function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const minutes = Math.round(diff / 60000);
  if (minutes < 1) return 'agora mesmo';
  if (minutes < 60) return `${minutes} ${minutes === 1 ? 'minuto' : 'minutos'} atrás`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? 'hora' : 'horas'} atrás`;
  const days = Math.round(hours / 24);
  return `${days} ${days === 1 ? 'dia' : 'dias'} atrás`;
}

export function HistoryScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { history, historyLoading, refreshHistory } = useAppStore();

  useFocusEffect(
    useCallback(() => {
      void refreshHistory();
    }, [refreshHistory]),
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Histórico</Text>
        <Text style={styles.headerCount}>{history.length} verificações</Text>
      </View>

      <FlatList
        data={history}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={historyLoading} onRefresh={refreshHistory} tintColor={colors.cyan} />
        }
        ListEmptyComponent={
          <EmptyState
            icon="time-outline"
            title="Nenhuma verificação ainda"
            description="Volte para a Home e envie um vídeo ou áudio para começar."
          />
        }
        renderItem={({ item }) => (
          <HistoryRow item={item} onPress={() => navigation.navigate('Result', { id: item.id })} />
        )}
      />
    </SafeAreaView>
  );
}

function HistoryRow({ item, onPress }: { item: Verification; onPress: () => void }) {
  const done = item.status === 'done' && item.result;
  const style = verdictStyle(item.result?.verdict);
  const pending = item.status === 'queued' || item.status === 'processing';

  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}>
      <View style={[styles.thumb, { backgroundColor: done ? `${style.color}1A` : colors.surface2 }]}>
        <Ionicons
          name={item.kind === 'audio' ? 'musical-notes' : 'videocam'}
          size={18}
          color={done ? style.color : colors.dim}
        />
      </View>

      <View style={styles.rowBody}>
        <Text style={styles.rowTitle} numberOfLines={1}>
          {item.title}
        </Text>
        <Text style={styles.rowTime}>{relativeTime(item.createdAt)}</Text>
      </View>

      {pending ? (
        <Badge label="Analisando" color={colors.cyan} />
      ) : item.status === 'failed' ? (
        <Badge label="Falhou" color={colors.dim} />
      ) : (
        <Badge label={style.shortLabel} color={style.color} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.ink },
  header: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 6,
  },
  headerTitle: { color: colors.text, fontSize: 20, fontWeight: '800', letterSpacing: -0.4 },
  headerCount: { color: colors.dim, fontSize: 12.5 },
  list: { padding: 20, paddingTop: 10, gap: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.lineSoft,
    backgroundColor: colors.surface,
  },
  rowPressed: { borderColor: `${colors.cyan}59` },
  thumb: { width: 46, height: 42, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  rowBody: { flex: 1 },
  rowTitle: { color: colors.text, fontSize: 13.5, fontWeight: '700', marginBottom: 3 },
  rowTime: { color: colors.dim, fontSize: 11.5 },
});
