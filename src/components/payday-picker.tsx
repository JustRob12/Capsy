import { View } from 'react-native';
import Animated, { useAnimatedStyle, withSpring, withTiming } from 'react-native-reanimated';
import { nth, WEEKDAYS } from '@/domain/dates';
import { showTyped, toNumber } from '@/domain/money';
import type { Job, PayRule, PaySchedule } from '@/domain/types';
import { useColors } from '@/theme';
import { SPRING } from '@/motion';
import { buzz, Card, Field, IconTile, layout, Press, Row, s, Segmented, T, Toggle } from './ui';

type Rule = Pick<PayRule, 'schedule' | 'payDays'>;
export type Pay = Rule & Pick<Job, 'fridayBefore' | 'takeHome'>;

export const OFTEN: Record<PaySchedule, string> = { twice: 'Twice a month', monthly: 'Monthly', weekly: 'Weekly' };
/** "15 and 30", "26" or "Friday". */
export const payDaysText = ({ schedule, payDays }: Rule) => (schedule === 'weekly' ? WEEKDAYS[payDays[0]] : payDays.join(' and '));
/** "15 and 30", "Monthly on the 26th" or "Every Friday". */
export const scheduleText = (r: Rule) => (r.schedule === 'weekly' ? `Every ${payDaysText(r)}` : r.schedule === 'monthly' ? `Monthly on the ${nth(r.payDays[0])}` : payDaysText(r));

export function MainBadge() {
  const c = useColors();
  return <View style={{ borderRadius: 14, paddingHorizontal: 11, paddingVertical: 5, backgroundColor: c.tint }}><T t="footStrong" c="deep">Main job</T></View>;
}

function Day({ n, on, onPress }: { n: number; on: boolean; onPress: () => void }) {
  const c = useColors();
  const a = useAnimatedStyle(() => ({ opacity: withTiming(on ? 1 : 0, { duration: 150 }), transform: [{ scale: withSpring(on ? 1 : 0.4, SPRING) }] }));
  return (
    <Press scale={0.85} onPress={onPress} accessibilityLabel={`Day ${n}`} accessibilityState={{ selected: on }} style={[s.center, { width: `${100 / 7}%`, height: 46 }]}>
      <Animated.View style={[{ position: 'absolute', width: 42, height: 42, borderRadius: 21, backgroundColor: c.main }, a]} />
      <T t={on ? 'headline' : 'body'} color={on ? '#FFFFFF' : c.ink} allowFontScaling={false}>{n}</T>
    </Press>
  );
}

/** How often and on which days. */
export function SchedulePicker({ value: v, onChange }: { value: Rule; onChange: (r: Rule) => void }) {
  const pick = (n: number) => {
    if (v.schedule !== 'twice') return onChange({ ...v, payDays: [n] });
    if (v.payDays.includes(n)) return v.payDays.length > 1 ? onChange({ ...v, payDays: v.payDays.filter((d) => d !== n) }) : buzz();
    onChange({ ...v, payDays: [...v.payDays.slice(-1), n].sort((a, b) => a - b) });
  };
  return (
    <>
      <Segmented<PaySchedule> items={(['twice', 'monthly', 'weekly'] as const).map((value) => ({ value, label: OFTEN[value] }))} value={v.schedule} onChange={(schedule) => onChange({ schedule, payDays: schedule === 'twice' ? [15, 30] : schedule === 'monthly' ? [30] : [5] })} />
      <Card pad={12}>
        {v.schedule === 'weekly' ? (
          WEEKDAYS.map((d, i) => <Row key={d} title={d} last={i === 6} onPress={() => pick(i)}>{v.payDays[0] === i && <IconTile name="check" size={28} />}</Row>)
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{Array.from({ length: 31 }, (_, i) => <Day key={i} n={i + 1} on={v.payDays.includes(i + 1)} onPress={() => pick(i + 1)} />)}</View>
        )}
      </Card>
    </>
  );
}

export function PaydayPicker({ value: v, onChange }: { value: Pay; onChange: (p: Pay) => void }) {
  return (
    <>
      <SchedulePicker value={v} onChange={(r) => onChange({ ...v, ...r })} />
      <Card pad={4} style={{ paddingHorizontal: 16 }}>
        <View style={s.row}>
          <IconTile name="peso" />
          <View style={{ flex: 1 }}><Field label="Take-home pay" prefix="₱" placeholder="ex. 28,500" keyboardType="decimal-pad" maxLength={11} value={v.takeHome ? showTyped(String(v.takeHome)) : ''} onChangeText={(t) => onChange({ ...v, takeHome: toNumber(t) })} last /></View>
        </View>
        {v.schedule !== 'weekly' && (
          <Animated.View layout={layout}><Row icon="repeat" title="If payday is a weekend" sub={v.fridayBefore ? 'Use the Friday before' : 'Keep the same date'} last><Toggle label="Use the Friday before a weekend" value={v.fridayBefore} onChange={(fridayBefore) => onChange({ ...v, fridayBefore })} /></Row></Animated.View>
        )}
      </Card>
    </>
  );
}
