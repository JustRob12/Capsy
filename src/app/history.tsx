import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, SectionList, TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EntryRow } from '@/components/entry-row';
import { Icon } from '@/components/icon';
import { toast } from '@/components/overlays';
import { WalletSheet } from '@/components/pickers';
import { Chip, Empty, enter, Round, s, Screen, T } from '@/components/ui';
import { categoryFor } from '@/domain/catalog';
import { clock, dayKey, fromKey, relativeDay } from '@/domain/dates';
import { peso } from '@/domain/money';
import type { Entry } from '@/domain/types';
import { exportEntries } from '@/services/backup';
import { labelOf } from '@/domain/types';
import { useNow, useStore } from '@/store';
import { TYPE, useColors } from '@/theme';

export default function History() {
  const c = useColors();
  const inset = useSafeAreaInsets();
  const p = useLocalSearchParams<{ walletId?: string }>();
  const { entries, wallets } = useStore();
  const now = useNow();
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<'all' | 'expense' | 'income'>('all');
  const [walletId, setWallet] = useState(p.walletId);
  const [pick, setPick] = useState(false);
  const sections = useMemo(() => {
    const find = q.trim().toLowerCase();
    const days = new Map<string, Entry[]>();
    for (const e of entries) {
      if (kind !== 'all' && e.kind !== kind) continue;
      if (walletId && e.walletId !== walletId && e.toWalletId !== walletId) continue;
      if (find && !`${e.title} ${categoryFor(e.category).name} ${e.amount}`.toLowerCase().includes(find)) continue;
      const k = dayKey(new Date(e.date));
      days.set(k, [...(days.get(k) ?? []), e]);
    }
    return [...days].map(([key, data]) => ({ key, data, total: data.reduce((n, e) => (e.kind === 'expense' ? n + e.amount : n), 0) }));
  }, [entries, q, kind, walletId]);
  return (
    <Screen title="History" scroll={false} gap={12} right={<Round icon="share" label="Export entries" onPress={() => exportEntries().catch(() => toast('The file could not be shared'))} />}>
      <Animated.View entering={enter(0)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, height: 48, borderRadius: 24, backgroundColor: c.card, paddingHorizontal: 16 }}>
        <Icon name="search" size={18} color={c.slateDeep} />
        <TextInput accessibilityLabel="Search entries" value={q} onChangeText={setQ} placeholder="Search entries" placeholderTextColor={c.slateDeep} selectionColor={c.main} autoCorrect={false} style={[TYPE.body, { flex: 1, color: c.ink, height: 46, lineHeight: undefined, paddingVertical: 0 }]} />
        {!!q && <Round size={30} icon="close" label="Clear" bg={c.page} onPress={() => setQ('')} />}
      </Animated.View>
      <Animated.View entering={enter(1)} style={{ marginHorizontal: -16 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
          <Chip label="All" on={kind === 'all'} onPress={() => { setKind('all'); setWallet(undefined); }} />
          <Chip label="Expenses" on={kind === 'expense'} onPress={() => setKind('expense')} />
          <Chip label="Income" on={kind === 'income'} onPress={() => setKind('income')} />
          <Chip icon="card" label={labelOf(wallets, walletId) ?? 'Wallet'} on={!!walletId} onPress={() => (walletId ? setWallet(undefined) : setPick(true))} />
        </ScrollView>
      </Animated.View>
      <SectionList
        style={{ marginHorizontal: -16, marginBottom: -24 - inset.bottom }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: inset.bottom + 32 }}
        sections={sections}
        keyExtractor={(e) => e.id}
        stickySectionHeadersEnabled={false}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={14}
        renderSectionHeader={({ section: x }) => <View style={[s.between, { paddingHorizontal: 4, paddingTop: 10, paddingBottom: 8 }]}><T t="subStrong" c="slateDeep">{relativeDay(fromKey(x.key), now)}</T>{x.total > 0 && <T t="subStrong" c="slateDeep">{peso(x.total)}</T>}</View>}
        renderItem={({ item, index, section: x }) => {
          const last = index === x.data.length - 1;
          return <View style={{ backgroundColor: c.card, paddingHorizontal: 16, paddingTop: index ? 0 : 4, paddingBottom: last ? 4 : 0, borderTopLeftRadius: index ? 0 : 26, borderTopRightRadius: index ? 0 : 26, borderBottomLeftRadius: last ? 26 : 0, borderBottomRightRadius: last ? 26 : 0 }}><EntryRow entry={item} walletId={walletId} note={clock(new Date(item.date))} last={last} /></View>;
        }}
        ListEmptyComponent={<Empty icon="search" title={entries.length ? 'No matches' : 'No entries yet'} text={entries.length ? 'Try another word or filter.' : 'What you add shows up here, day by day.'} />}
      />
      <WalletSheet open={pick} onClose={() => setPick(false)} onPick={setWallet} value={walletId} title="Show one wallet" />
    </Screen>
  );
}
