import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { MONTHS } from '@/domain/dates';
import { useColors } from '@/theme';
import { Icon } from './icon';
import { s, SOFT, T } from './ui';

export type Capsule = { date?: Date; state: 'done' | 'next' | 'later' | 'last' };
function One({ item, i, height, width, bare }: { item: Capsule; i: number; height: number; width: `${number}%`; bare?: boolean }) {
  const c = useColors();
  const f = useSharedValue(0);
  const full = item.state === 'done' || (item.state === 'last' && !bare);
  useEffect(() => { f.set(withDelay(100 + Math.min(i, 24) * 30, withSpring(full ? 1 : 0, SOFT))); }, [full, i, f]);
  const a = useAnimatedStyle(() => ({ height: `${f.value * 100}%` }));
  const icon = item.state === 'done' ? 'check' : item.state === 'next' ? 'plus' : item.state === 'last' ? 'flag' : 'peso';
  return (
    <View style={{ width, alignItems: 'center', gap: 5 }}>
      <View style={[s.center, { width: '80%', maxWidth: 38, height, borderRadius: 19, overflow: 'hidden', backgroundColor: item.state === 'next' ? c.card : c.tint, borderWidth: item.state === 'next' ? 2 : 0, borderColor: c.main }]}>
        <Animated.View style={[{ position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: c.main }, a]} />
        {!bare && <Icon name={icon} size={14} color={full ? '#FFFFFF' : c.main} />}
      </View>
      {!bare && item.date && <T t="tab" c="slateDeep" allowFontScaling={false}>{MONTHS[item.date.getMonth()].slice(0, 3)}</T>}
    </View>
  );
}
export function Capsules({ items, perRow, height = 74, bare }: { items: Capsule[]; perRow: number; height?: number; bare?: boolean }) {
  const width = `${100 / perRow}%` as const;
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 }}>{items.map((item, i) => <One key={i} item={item} i={i} height={height} width={width} bare={bare} />)}</View>;
}
