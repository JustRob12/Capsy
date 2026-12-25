import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { peso } from '@/domain/money';
import { longDate } from '@/domain/dates';
import { alpha, useColors } from '@/theme';
import { Press, s, SOFT, T } from './ui';

type Day = { date: Date; key: string; spent: number };
function Column({ day, i, count, max, height, active, strong, label, colors, say, onPress }: { say: string; day: Day; i: number; count: number; max: number; height: number; active: boolean; strong: boolean; label: boolean; colors: { track: string; strong: string; fill: string; on: string; text: string }; onPress?: () => void }) {
  const h = useSharedValue(0);
  const width = 100 / count;
  const target = day.spent > 0 ? Math.max(0.16, Math.min(1, day.spent / max)) : 0;
  useEffect(() => { h.set(withDelay(120 + i * 28, withSpring(target, SOFT))); }, [target, i, h]);
  const a = useAnimatedStyle(() => ({ height: Math.max(0, h.value) * height }));
  const wide = count <= 16 ? 0.8 : 0.72;
  return (
    <Press scale={0.92} disabled={!onPress} onPress={onPress} accessibilityLabel={say} style={{ width: `${width}%`, alignItems: 'center', gap: 6 }}>
      <View style={{ width: `${wide * 100}%`, height, borderRadius: 10, backgroundColor: active || strong ? colors.strong : colors.track, overflow: 'hidden', justifyContent: 'flex-end' }}>
        <Animated.View style={[{ borderRadius: 10, backgroundColor: active || strong ? colors.on : colors.fill }, a]} />
      </View>
      <View style={[s.center, { width: 22, height: 22, borderRadius: 11, backgroundColor: active ? colors.on : 'transparent' }]}>
        {label && <T t="tab" color={active ? '#FFFFFF' : colors.text} allowFontScaling={false} numberOfLines={1} style={{ width: 24, textAlign: 'center' }}>{day.date.getDate()}</T>}
      </View>
    </Press>
  );
}

/** One capsule for each day of the pay period. It fills with what was spent that day. */
export function DayBars({ days, active, strong, height = 102, onDay, white, money = peso }: { days: Day[]; active?: string; strong?: string; height?: number; onDay?: (key: string) => void; white?: boolean; money?: (n: number) => string }) {
  const c = useColors();
  const max = Math.max(1, ...days.map((d) => d.spent));
  const colors = white
    ? { track: alpha('#FFFFFF', 0.24), strong: alpha('#FFFFFF', 0.24), fill: '#FFFFFF', on: '#FFFFFF', text: '#FFFFFF' }
    : { track: c.dark ? alpha(c.soft, 0.18) : alpha(c.main, 0.14), strong: alpha(c.main, 0.3), fill: c.soft, on: c.main, text: c.slateDeep };
  const every = days.length > 16 ? 5 : 1;
  return (
    <View style={{ flexDirection: 'row' }}>
      {days.map((d, i) => (
        <Column key={d.key} say={`${longDate(d.date)}, ${money(d.spent)} spent`} day={d} i={i} count={days.length} max={max} height={height} active={d.key === active} strong={d.key === strong} label={d.key === active || i % every === 0} colors={colors} onPress={onDay && (() => onDay(d.key))} />
      ))}
    </View>
  );
}
