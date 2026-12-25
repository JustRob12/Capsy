import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { BillRow } from '@/components/bill-row';
import { Capsules } from '@/components/goal-capsules';
import { Icon } from '@/components/icon';
import { Bar, Button, Card, Empty, enter, IconTile, layout, Press, Rolling, Round, s, Screen, Section, Segmented, SPRING, T } from '@/components/ui';
import { billsIn, goalDates, nextDue, nextPayday, paydaysLeft, saved, type Period } from '@/domain/budget';
import { categoryFor } from '@/domain/catalog';
import { addDays, dayKey, daysBetween, shortDate } from '@/domain/dates';
import { peso } from '@/domain/money';
import type { CategoryId, Data } from '@/domain/types';
import { photoUri } from '@/services/photos';
import { useData, useNow, useSummary } from '@/store';
import { useColors } from '@/theme';

function Mark({ icon, paid, i }: { icon: string; paid: boolean; i: number }) {
  const c = useColors();
  const k = useSharedValue(0);
  useEffect(() => { k.set(withDelay(150 + i * 30, withSpring(1, SPRING))); }, [i, k]);
  const a = useAnimatedStyle(() => ({ transform: [{ scaleY: k.value }], opacity: k.value }));
  return <Animated.View style={[s.center, { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: 10, backgroundColor: paid ? c.slate : c.main }, a]}><Icon name={paid ? 'check' : icon} size={11} color="#FFFFFF" /></Animated.View>;
}

function Bills({ data, now, period }: { data: Data; now: Date; period: Period }) {
  const c = useColors();
  const here = billsIn(data.bills, period);
  const left = here.filter((b) => !b.paid).reduce((n, b) => n + b.bill.amount, 0);
  const next = [...here.filter((b) => !b.paid), ...data.bills.filter((b) => !here.some((h) => h.bill.id === b.id && !h.paid)).map((bill) => ({ bill, date: nextDue(bill, now) }))].sort((a, b) => a.date.getTime() - b.date.getTime());
  if (!data.bills.length) return <Empty icon="calendar" title="Add your bills" text="Capsy sets them aside on payday, so the rest is truly yours to spend." action="Add a bill" onAction={() => router.push('/bill')} />;
  return (
    <>
      <Card i={1} style={{ gap: 14 }}>
        <View><T t="subStrong" c="slateDeep">Left to pay before payday</T><Rolling t="large" value={peso(left)} /><T t="foot" c="slateDeep">Already set aside, so it is not in your daily amount.</T></View>
        <View style={{ flexDirection: 'row' }}>
          {Array.from({ length: period.days }, (_, i) => {
            const d = addDays(period.start, i);
            const b = here.find((x) => dayKey(x.date) === dayKey(d));
            const today = dayKey(d) === dayKey(now);
            return (
              <View key={i} style={{ flex: 1, alignItems: 'center', gap: 5 }}>
                <View style={{ width: '80%', height: 76, borderRadius: 10, backgroundColor: c.line }}>{b && <Mark i={i} icon={b.bill.icon} paid={b.paid} />}</View>
                <View style={[s.center, { width: 22, height: 22, borderRadius: 11, backgroundColor: today ? c.tile : 'transparent' }]}>{(period.days <= 16 || today || i % 5 === 0) && <T t="tab" color={today ? '#FFFFFF' : c.slateDeep} allowFontScaling={false} numberOfLines={1} style={{ width: 24, textAlign: 'center' }}>{d.getDate()}</T>}</View>
              </View>
            );
          })}
        </View>
      </Card>
      <Section i={2} title="Coming up"><Card pad={4} style={{ paddingHorizontal: 16 }}>{next.map((b, i) => <Animated.View key={b.bill.id} layout={layout}><BillRow bill={b.bill} date={b.date} last={i === next.length - 1} note={b.date > period.end ? 'Next cutoff' : undefined} /></Animated.View>)}</Card></Section>
    </>
  );
}

const COUNT = ['None', 'One', 'Both', 'All three', 'All four', 'All five', 'All six', 'All seven', 'All eight'];
function Budgets({ data, now }: { data: Data; now: Date }) {
  const c = useColors();
  const sum = useSummary();
  const list = (Object.entries(data.settings.budgets) as [CategoryId, number][]).map(([id, budget]) => ({ ...categoryFor(id), budget, spent: sum.byCategory[id] ?? 0 }));
  if (!list.length) return <Empty icon="tag" title="Give each category a limit" text="Set how much you want to spend on food, fares and the rest each cutoff." action="Set budgets" onAction={() => router.push('/budgets')} />;
  const day = daysBetween(sum.period.start, now) + 1;
  const pace = day / sum.period.days;
  const fast = list.filter((x) => x.spent > x.budget * pace);
  const title = !fast.length ? (list.length === 1 ? `${list[0].name} is on pace` : `${COUNT[list.length]} are on pace`) : fast.length === 1 ? `${fast[0].name} is ahead of pace` : `${fast.length} are ahead of pace`;
  return (
    <>
      <Animated.View entering={enter(0)} style={{ paddingHorizontal: 4, gap: 2 }}><T t="title">{title}</T><T t="sub" c="slateDeep">The dark line marks today, day {day} of {sum.period.days}.</T></Animated.View>
      {list.map((x, i) => {
        const left = x.budget - x.spent;
        return (
          <Card key={x.id} i={i + 1} style={{ gap: 12 }}>
            <View style={s.row}>
              <IconTile name={x.icon} />
              <View style={{ flex: 1 }}><T t="headline">{x.name}</T><T t="foot" c="slateDeep">{peso(x.spent)} of {peso(x.budget)}</T></View>
              <View style={{ alignItems: 'flex-end' }}><T t="amount" c={left < 0 ? 'over' : 'ink'}>{peso(Math.abs(left))}</T><T t="foot" c="slateDeep">{left < 0 ? 'over' : 'left'}</T></View>
            </View>
            <View style={{ justifyContent: 'center' }}>
              <Bar value={x.spent / x.budget} height={16} color={left < 0 ? c.overFill : c.main} bg={c.line} delay={150 + i * 80} />
              <View style={{ position: 'absolute', left: `${Math.min(99, pace * 100)}%`, width: 3, height: 24, borderRadius: 2, backgroundColor: c.ink }} />
            </View>
          </Card>
        );
      })}
      <Button kind="soft" label="Change budgets" onPress={() => router.push('/budgets')} />
    </>
  );
}

function Goals({ data, now }: { data: Data; now: Date }) {
  const c = useColors();
  const sum = useSummary();
  if (!data.goals.length) return <Empty icon="target" title="What are you saving for?" text="Pick a goal and Capsy puts a little in it every payday." action="Start a goal" onAction={() => router.push('/goal/new')} />;
  const next = data.goals.reduce((n, g) => n + Math.min(g.each, Math.max(0, g.target - saved(g, data.entries))), 0);
  return (
    <>
      <Animated.View entering={enter(0)} style={{ paddingHorizontal: 4, gap: 2 }}><T t="title">{next ? `${peso(next)} goes in on ${shortDate(nextPayday(sum.period))}` : 'Every goal is reached'}</T><T t="sub" c="slateDeep">Each capsule is one payday.</T></Animated.View>
      {data.goals.map((g, i) => {
        const have = saved(g, data.entries);
        const left = paydaysLeft(g, have);
        const done = Math.max(have > 0 ? 1 : 0, Math.floor(have / g.each));
        const dates = goalDates(g, have, now, data.settings);
        const count = done + left;
        return (
          <Card key={g.id} i={i + 1} pad={0}>
            <Press scale={0.98} onPress={() => router.push(`/goal/${g.id}`)} style={{ padding: 16, gap: 14 }}>
              <View style={s.row}>
                {g.photo ? <Image source={{ uri: photoUri(g.photo) }} style={{ width: 44, height: 44, borderRadius: 14 }} contentFit="cover" /> : <IconTile name={g.icon} />}
                <View style={{ flex: 1 }}><T t="headline" numberOfLines={1}>{g.name}</T><T t="foot" c="slateDeep">{left ? `Ready ${shortDate(dates[dates.length - 1])}` : 'You made it'}</T></View>
                <Icon name="right" size={15} color={c.slate} />
              </View>
              {count <= 30 ? <Capsules bare height={56} perRow={Math.max(8, count)} items={Array.from({ length: count }, (_, k) => ({ state: k < done ? 'done' : 'later' }))} /> : <Bar value={have / g.target} height={20} color={c.main} bg={c.tint} />}
              <View style={s.between}><T t="footStrong">{peso(have)} of {peso(g.target)}</T><T t="foot" c="slateDeep">{left ? `${left} ${left === 1 ? 'payday' : 'paydays'} to go` : 'Goal reached'}</T></View>
            </Press>
          </Card>
        );
      })}
      <Button kind="soft" label="Start a goal" onPress={() => router.push('/goal/new')} />
    </>
  );
}

export default function Plan() {
  const data = useData();
  const now = useNow();
  const sum = useSummary();
  const [tab, setTab] = useState<'Bills' | 'Budgets' | 'Goals'>('Bills');
  return (
    <Screen tab title="Plan" right={<Round icon="plus" label={tab === 'Bills' ? 'Add a bill' : tab === 'Budgets' ? 'Set budgets' : 'Start a goal'} onPress={() => router.push(tab === 'Bills' ? '/bill' : tab === 'Budgets' ? '/budgets' : '/goal/new')} />}>
      <Segmented items={(['Bills', 'Budgets', 'Goals'] as const).map((v) => ({ value: v, label: v }))} value={tab} onChange={setTab} />
      <View key={tab} style={{ gap: 16 }}>{tab === 'Bills' ? <Bills data={data} now={now} period={sum.period} /> : tab === 'Budgets' ? <Budgets data={data} now={now} /> : <Goals data={data} now={now} />}</View>
    </Screen>
  );
}
