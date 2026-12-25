import { router } from 'expo-router';
import { View } from 'react-native';
import { Kin } from '@/components/kin';
import { StreakDays } from '@/components/streak-days';
import { Button, Card, Row, Screen, T } from '@/components/ui';
import { addDays, dayKey, daysBetween, fromKey, MONTHS, shortDate, WEEKDAYS } from '@/domain/dates';
import type { Best } from '@/domain/types';
import { useNow, useStore, useStreak } from '@/store';

const daysText = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`;
const span = ({ from, to }: Best) => {
  const [a, b] = [fromKey(from), fromKey(to)];
  return from === to ? shortDate(a) : a.getMonth() === b.getMonth() ? `${MONTHS[a.getMonth()]} ${a.getDate()} to ${b.getDate()}` : `${shortDate(a)} to ${shortDate(b)}`;
};

export default function StreakDetails() {
  const now = useNow();
  const { active, capsule } = useStore((x) => x.settings);
  const { count, goal, level, today, best, missed } = useStreak();
  const left = goal - count;
  const ago = missed ? daysBetween(missed, now) : 0;
  const day = missed && (ago === 1 ? 'yesterday' : ago < 7 ? WEEKDAYS[missed.getDay()] : shortDate(missed));
  const title = count ? daysText(count) : missed ? `${capsule} is empty again` : `${capsule} is empty`;
  const text = missed ? `You missed ${day}, so the count is back to 0. Log anything today to start a new streak.`
    : !count ? 'Log anything today to start your streak.'
    : `${left ? `${capsule} is full at ${daysText(goal)}. ${left} more to go.` : `${capsule} is full. Keep going for the next one.`}${today ? '' : ' Log something today to keep it.'}`;
  return (
    <Screen title="Your streak">
      <View style={{ alignItems: 'center', gap: 6, paddingTop: 4 }}>
        <Kin size={172} pose={count ? 'wave' : missed ? 'sleep' : 'wave'} count={count} level={level} />
        <T t="large" center>{title}</T>
        <T c="slateDeep" center style={{ paddingHorizontal: 12 }}>{text}</T>
      </View>
      <Card i={1} pad={14}><StreakDays from={addDays(now, -6)} active={active} now={now} /></Card>
      {best && best.count > count && <Card i={2} pad={4} style={{ paddingHorizontal: 16 }}><Row icon="flame" title="Best streak" sub={span(best)} right={daysText(best.count)} last /></Card>}
      {!active.includes(dayKey(now)) && <Button label="Add an expense" onPress={() => router.push('/add')} />}
      <Card i={3} pad={4} style={{ paddingHorizontal: 16 }}>
        <Row icon="plus" title="Log an expense or income" sub="Typed, spoken or scanned" onPress={() => router.push('/add')} />
        <Row icon="swap" title="Make a transfer" sub="Between your own wallets" onPress={() => router.push('/transfer')} />
        <Row icon="target" title="Start a goal" sub="For one wallet or all wallets" onPress={() => router.push('/goal/new')} />
        <Row icon="calendar" title="Pay a bill" sub="Mark it as paid" last onPress={() => router.navigate('/plan')} />
      </Card>
      <T t="foot" c="slateDeep" style={{ paddingHorizontal: 4 }}>One of these each day adds 1 to your streak. Doing more on the same day still counts as 1.</T>
    </Screen>
  );
}
