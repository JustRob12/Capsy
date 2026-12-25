import { View } from 'react-native';
import Animated, { useAnimatedStyle, withSpring, withTiming } from 'react-native-reanimated';
import { WEEKDAYS } from '@/domain/dates';
import type { PaySchedule } from '@/domain/types';
import { useColors } from '@/theme';
import { buzz, Card, Field, IconTile, layout, Press, Row, s, Segmented, T, Toggle } from './ui';
import { showTyped, toNumber } from '@/domain/money';

export type Pay = { schedule: PaySchedule; payDays: number[]; fridayBefore: boolean; takeHome: number };

function Day({ n, on, onPress }: { n: number; on: boolean; onPress: () => void }) {
  const c = useColors();
  const a = useAnimatedStyle(() => ({ opacity: withTiming(on ? 1 : 0, { duration: 150 }), transform: [{ scale: withSpring(on ? 1 : 0.4, { damping: 12, stiffness: 260 }) }] }));
  return (
    <Press scale={0.85} onPress={onPress} accessibilityLabel={`Day ${n}`} accessibilityState={{ selected: on }} style={[s.center, { width: `${100 / 7}%`, height: 46 }]}>
      <Animated.View style={[{ position: 'absolute', width: 42, height: 42, borderRadius: 21, backgroundColor: c.main }, a]} />
      <T t={on ? 'headline' : 'body'} color={on ? '#FFFFFF' : c.ink} allowFontScaling={false}>{n}</T>
    </Press>
  );
}

export function PaydayPicker({ value: v, onChange }: { value: Pay; onChange: (p: Pay) => void }) {
  const pick = (n: number) => {
    if (v.schedule !== 'twice') return onChange({ ...v, payDays: [n] });
    if (v.payDays.includes(n)) return v.payDays.length > 1 ? onChange({ ...v, payDays: v.payDays.filter((d) => d !== n) }) : buzz();
    onChange({ ...v, payDays: [...v.payDays.slice(-1), n].sort((a, b) => a - b) });
  };
  return (
    <>
      <Segmented<PaySchedule> items={[{ value: 'twice', label: 'Twice a month' }, { value: 'monthly', label: 'Monthly' }, { value: 'weekly', label: 'Weekly' }]} value={v.schedule} onChange={(schedule) => onChange({ ...v, schedule, payDays: schedule === 'twice' ? [15, 30] : schedule === 'monthly' ? [30] : [5] })} />
      <Card pad={12}>
        {v.schedule === 'weekly' ? (
          WEEKDAYS.map((d, i) => <Row key={d} title={d} last={i === 6} onPress={() => pick(i)}>{v.payDays[0] === i && <Animated.View entering={undefined}><IconTile name="check" size={28} /></Animated.View>}</Row>)
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{Array.from({ length: 31 }, (_, i) => <Day key={i} n={i + 1} on={v.payDays.includes(i + 1)} onPress={() => pick(i + 1)} />)}</View>
        )}
      </Card>
      <Card pad={4} style={{ paddingHorizontal: 16 }}>
        <View style={s.row}>
          <IconTile name="peso" />
          <View style={{ flex: 1 }}><Field label="Take-home pay" prefix="₱" placeholder="₱0" keyboardType="decimal-pad" maxLength={11} value={v.takeHome ? showTyped(String(v.takeHome)) : ''} onChangeText={(t) => onChange({ ...v, takeHome: toNumber(t) })} last /></View>
        </View>
        {v.schedule !== 'weekly' && (
          <Animated.View layout={layout}><Row icon="repeat" title="If payday is a weekend" sub={v.fridayBefore ? 'Use the Friday before' : 'Keep the same date'} last><Toggle label="Use the Friday before a weekend" value={v.fridayBefore} onChange={(fridayBefore) => onChange({ ...v, fridayBefore })} /></Row></Animated.View>
        )}
      </Card>
    </>
  );
}
