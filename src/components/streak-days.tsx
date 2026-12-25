import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { addDays, dayKey, longDate, WEEKDAYS } from '@/domain/dates';
import { useColors } from '@/theme';
import { Icon } from './icon';
import { s, T } from './ui';
import { SOFT } from '@/motion';

function One({ date, on, today, i }: { date: Date; on: boolean; today: boolean; i: number }) {
  const c = useColors();
  const f = useSharedValue(0);
  useEffect(() => { f.set(withDelay(150 + i * 60, withSpring(on ? 1 : 0, SOFT))); }, [on, i, f]);
  const a = useAnimatedStyle(() => ({ height: `${f.value * 100}%` }));
  return (
    <View accessible accessibilityLabel={`${longDate(date)}, ${on ? 'counted' : 'not counted'}`} style={{ flex: 1, alignItems: 'center', gap: 7 }}>
      <View style={[s.center, { width: 34, height: 56, borderRadius: 17, overflow: 'hidden', backgroundColor: c.tint }]}>
        <Animated.View style={[{ position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: c.main }, a]} />
        {on && <Icon name="check" size={14} color="#FFFFFF" />}
      </View>
      <T t={today ? 'footStrong' : 'foot'} c={today ? 'deep' : 'slateDeep'} allowFontScaling={false}>{WEEKDAYS[date.getDay()].slice(0, 3)}</T>
    </View>
  );
}
/** Seven days in a row, filled when something was logged. */
export function StreakDays({ from, active, now }: { from: Date; active: string[]; now: Date }) {
  return <View style={{ flexDirection: 'row' }}>{Array.from({ length: 7 }, (_, i) => { const date = addDays(from, i); return <One key={i} i={i} date={date} on={active.includes(dayKey(date))} today={dayKey(date) === dayKey(now)} />; })}</View>;
}
