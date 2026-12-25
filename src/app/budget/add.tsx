import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { Icon } from '@/components/icon';
import { toast } from '@/components/overlays';
import { Button, cheer, enter, IconTile, Press, s, Screen, T } from '@/components/ui';
import { READY_MADE } from '@/domain/catalog';
import { peso } from '@/domain/money';
import type { Preset } from '@/domain/types';
import { useStore } from '@/store';
import { useColors } from '@/theme';

function Pick({ p, on, added, onPress, onLongPress }: { p: Preset; on: boolean; added: boolean; onPress: () => void; onLongPress?: () => void }) {
  const c = useColors();
  const a = useAnimatedStyle(() => ({ borderColor: withTiming(on ? c.main : c.card, { duration: 160 }) }));
  return (
    <Press onPress={added ? onLongPress : onPress} onLongPress={onLongPress} disabled={added && !onLongPress} accessibilityLabel={`${p.name}, ${added ? 'added' : peso(p.amount)}`} accessibilityState={{ selected: on }} style={{ width: '48%', flexGrow: 1 }}>
      <Animated.View style={[s.row, { minHeight: 64, gap: 10, borderRadius: 20, borderWidth: 2, paddingHorizontal: 11, backgroundColor: c.card, opacity: added ? 0.55 : 1 }, a]}>
        <IconTile name={p.icon} size={38} color={on ? '#FFFFFF' : undefined} bg={on ? c.main : undefined} />
        <View style={{ flex: 1 }}><T t="subStrong" numberOfLines={1} adjustsFontSizeToFit>{p.name}</T><T t="foot" c="slateDeep">{added ? 'Added' : peso(p.amount)}</T></View>
        {on && <Icon name="checkCircle" size={18} color={c.main} />}
      </Animated.View>
    </Press>
  );
}

export default function AddBudget() {
  const c = useColors();
  const { budgets, presets } = useStore((x) => x.settings);
  const [picked, setPicked] = useState<string[]>([]);
  const added = (p: Preset) => budgets[p.id] !== undefined;
  const mine = presets.filter((p) => !p.gone);
  const ready = [...READY_MADE].sort((a, b) => Number(added(a)) - Number(added(b)));
  const chosen = [...mine, ...READY_MADE].filter((p) => picked.includes(p.id) && !added(p));
  const flip = (id: string) => setPicked(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]);
  const save = () => {
    const before = budgets;
    useStore.getState().set({ budgets: { ...budgets, ...Object.fromEntries(chosen.map((p) => [p.id, p.amount])) } });
    cheer();
    router.back();
    toast(chosen.length === 1 ? `${chosen[0].name} is added` : `${chosen.length} budgets are added`, () => useStore.getState().set({ budgets: before }));
  };
  const grid = { flexDirection: 'row', flexWrap: 'wrap', gap: 10 } as const;
  return (
    <Screen title="Add a budget" left="close" gap={12} footer={<Button label={chosen.length > 1 ? `Add ${chosen.length} budgets` : chosen.length ? 'Add 1 budget' : 'Choose a budget'} disabled={!chosen.length} onPress={save} />}>
      <Animated.View entering={enter(0)} style={{ gap: 12 }}>
        <T t="headline" style={{ paddingHorizontal: 4 }}>My presets</T>
        <View style={grid}>
          {mine.map((p) => <Pick key={p.id} p={p} on={picked.includes(p.id) && !added(p)} added={added(p)} onPress={() => flip(p.id)} onLongPress={() => router.push({ pathname: '/budget/new', params: { id: p.id } })} />)}
          <Press onPress={() => router.push('/budget/new')} style={[s.center, { width: '48%', flexGrow: 1, flexDirection: 'row', gap: 8, height: 64, borderRadius: 20, borderWidth: 1.5, borderStyle: 'dashed', borderColor: c.slate }]}><Icon name="plus" size={17} color={c.deep} /><T t="subStrong" c="deep">New preset</T></Press>
        </View>
        {mine.length > 0 && <T t="foot" c="slateDeep" style={{ paddingHorizontal: 4 }}>Hold one of your presets to change or delete it.</T>}
      </Animated.View>
      <Animated.View entering={enter(1)} style={{ gap: 12 }}>
        <T t="headline" style={{ paddingHorizontal: 4 }}>Ready-made</T>
        <View style={grid}>
          {ready.map((p) => <Pick key={p.id} p={p} on={picked.includes(p.id) && !added(p)} added={added(p)} onPress={() => flip(p.id)} />)}
          {ready.length % 2 > 0 && <View style={{ width: '48%', flexGrow: 1 }} />}
        </View>
        <T t="foot" c="slateDeep" style={{ paddingHorizontal: 4 }}>Tap one or more. You can change each amount after adding it.</T>
      </Animated.View>
    </Screen>
  );
}
