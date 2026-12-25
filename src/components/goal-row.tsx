import { Image } from 'expo-image';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import type { Goal } from '@/domain/types';
import { photoUri } from '@/services/photos';
import { useColors } from '@/theme';
import { Bar, IconTile, Press, s, T } from './ui';

export const GoalTile = ({ goal: g }: { goal: Goal }) => (g.photo ? <Image source={{ uri: photoUri(g.photo) }} style={{ width: 44, height: 44, borderRadius: 14 }} contentFit="cover" /> : <IconTile name={g.icon} />);

/** One goal in a list, with how far it is. */
export function GoalRow({ goal: g, have, last, money }: { goal: Goal; have: number; last?: boolean; money: (n: number) => string }) {
  const c = useColors();
  const share = Math.min(1, have / g.target);
  return (
    <Press scale={0.98} onPress={() => router.push(`/goal/${g.id}`)} style={[s.row, { paddingVertical: 13 }]}>
      <GoalTile goal={g} />
      <View style={{ flex: 1, gap: 6 }}>
        <View style={[s.between, { gap: 10 }]}><T t="headline" numberOfLines={1} style={{ flex: 1 }}>{g.name}</T><T t="amount" c={share < 1 ? 'ink' : 'deep'}>{share < 1 ? `${Math.floor(share * 100)}%` : 'Reached'}</T></View>
        <Bar value={share} height={10} color={c.main} bg={c.tint} delay={200} />
        <T t="foot" c="slateDeep" numberOfLines={1}>{money(have)} of {money(g.target)}</T>
      </View>
      {!last && <View style={{ position: 'absolute', left: 56, right: 0, bottom: 0, height: StyleSheet.hairlineWidth, backgroundColor: c.line }} />}
    </Press>
  );
}
