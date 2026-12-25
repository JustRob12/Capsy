import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { peso } from '@/domain/money';
import { longDate } from '@/domain/dates';
import { alpha, THEMES, useColors } from '@/theme';
import { Press, s, T } from './ui';
import { SOFT } from '@/motion';

type Day = { date: Date; key: string; spent: number; came?: number };
function Fill({ share, i, height, color }: { share: number; i: number; height: number; color: string }) {
  const h = useSharedValue(0);
  useEffect(() => { h.set(withDelay(120 + i * 28, withSpring(share, SOFT))); }, [share, i, h]);
  const a = useAnimatedStyle(() => ({ height: Math.max(0, h.value) * height }));
  return <Animated.View style={[{ flex: 1, borderRadius: 10, backgroundColor: color }, a]} />;
}
const part = (n: number, max: number) => (n > 0 ? Math.max(0.16, Math.min(1, n / max)) : 0);

function Column({ day, i, count, max, maxCame, height, active, strong, label, colors, say, onPress }: { say: string; day: Day; i: number; count: number; max: number; maxCame: number; height: number; active: boolean; strong: boolean; label: boolean; colors: { track: string; strong: string; fill: string; on: string; text: string; came: string; cameOn: string; today: string }; onPress?: () => void }) {
  const width = 100 / count;
  const spent = part(day.spent, max);
  const came = part(day.came ?? 0, maxCame);
  const dark = active || strong;
  const wide = count <= 16 ? 0.8 : 0.72;
  return (
    <Press scale={0.92} disabled={!onPress} onPress={onPress} accessibilityLabel={say} style={{ width: `${width}%`, alignItems: 'center', gap: 6 }}>
      <View style={{ width: `${wide * 100}%`, height, borderRadius: 10, backgroundColor: dark ? colors.strong : colors.track, overflow: 'hidden', flexDirection: 'row', alignItems: 'flex-end', gap: 1.5 }}>
        {(spent > 0 || !came) && <Fill share={spent} i={i} height={height} color={dark ? colors.on : colors.fill} />}
        {came > 0 && <Fill share={came} i={i} height={height} color={dark ? colors.cameOn : colors.came} />}
      </View>
      <View style={[s.center, { width: 22, height: 22, borderRadius: 11, backgroundColor: active ? colors.today : 'transparent' }]}>
        {label && <T t="tab" color={active ? '#FFFFFF' : colors.text} allowFontScaling={false} numberOfLines={1} style={{ width: 24, textAlign: 'center' }}>{day.date.getDate()}</T>}
      </View>
    </Press>
  );
}

/** One capsule for each day of the pay period. Orange is what was spent and green is what came in, each against its own highest day. */
export function DayBars({ days, active, strong, height = 102, onDay, white, money = peso }: { days: Day[]; active?: string; strong?: string; height?: number; onDay?: (key: string) => void; white?: boolean; money?: (n: number) => string }) {
  const c = useColors();
  const max = Math.max(1, ...days.map((d) => d.spent));
  const maxCame = Math.max(1, ...days.map((d) => (white ? 0 : (d.came ?? 0))));
  const income = maxCame > 1;
  // The Leaf theme is green itself, so there spending keeps the original orange.
  const spend = c.main === THEMES.Leaf.main ? THEMES.Orange : c;
  const colors = white
    ? { track: alpha('#FFFFFF', 0.24), strong: alpha('#FFFFFF', 0.24), fill: '#FFFFFF', on: '#FFFFFF', text: '#FFFFFF', came: '#FFFFFF', cameOn: '#FFFFFF', today: '#FFFFFF' }
    : { track: c.dark ? alpha(c.soft, 0.18) : alpha(c.main, 0.14), strong: alpha(c.main, 0.3), fill: spend.soft, on: spend.main, text: c.slateDeep, came: c.dark ? '#4DB87F' : '#3DAA6D', cameOn: c.dark ? '#6FD39C' : '#1F7A4D', today: c.main };
  const every = days.length > 16 ? 5 : 1;
  return (
    <View style={{ gap: 6 }}>
    <View style={{ flexDirection: 'row' }}>
      {days.map((d, i) => (
        <Column key={d.key} say={`${longDate(d.date)}, ${money(d.spent)} spent${d.came && !white ? `, ${money(d.came)} came in` : ''}`} day={white ? { ...d, came: 0 } : d} i={i} count={days.length} max={max} maxCame={maxCame} height={height} active={d.key === active} strong={d.key === strong} label={d.key === active || (i % every === 0 && (every === 1 || (days[i - 1]?.key !== active && days[i + 1]?.key !== active)))} colors={colors} onPress={onDay && (() => onDay(d.key))} />
      ))}
    </View>
      {income && (
        <View style={[s.center, { flexDirection: 'row', gap: 18 }]}>
          {[['Spent', colors.fill], ['Came in', colors.came]].map(([name, color]) => <View key={name} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} /><T t="foot" c="slateDeep">{name}</T></View>)}
        </View>
      )}
    </View>
  );
}
