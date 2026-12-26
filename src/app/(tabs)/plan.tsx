import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { BillRow } from '@/components/bill-row';
import { ServiceTile } from '@/components/bill-tile';
import { GoalTile } from '@/components/goal-row';
import { Icon } from '@/components/icon';
import { PartRow } from '@/components/part-row';
import { Bar, Button, Card, Empty, enter, IconTile, layout, Press, Rolling, Round, s, Screen, Section, Segmented, T } from '@/components/ui';
import { SPRING } from '@/motion';
import { billsIn, goalBalance, partsLeft, perMonth, REMIND_DAYS, upcoming, type Period } from '@/domain/budget';
import { categoryFor } from '@/domain/catalog';
import { addDays, dayKey, daysBetween } from '@/domain/dates';
import { peso } from '@/domain/money';
import { POPULAR_SUBS } from '@/domain/services';
import { labelOf, type CategoryId, type Data } from '@/domain/types';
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
  const bills = data.bills.filter((b) => !b.sub && !b.parts);
  const here = billsIn(bills, period);
  const left = here.filter((b) => !b.paid).reduce((n, b) => n + b.bill.amount, 0);
  const next = upcoming(bills, period, now);
  const hasJob = data.settings.jobs.length > 0;
  if (!bills.length) return <Empty icon="calendar" title="Add your bills" text={hasJob ? 'Capsy sets them aside on payday, so the rest is truly yours to spend.' : 'See what is due this month, and get a reminder before each one.'} action="Add a bill" onAction={() => router.push('/bill')} />;
  return (
    <>
      <Card i={1} style={{ gap: 14 }}>
        <View><T t="subStrong" c="slateDeep">{hasJob ? 'Left to pay before payday' : 'Left to pay this month'}</T><Rolling t="large" value={peso(left)} /><T t="foot" c="slateDeep">{hasJob ? 'Already set aside, so it is not in your daily amount.' : 'Not paid yet, so it is still in your total.'}</T></View>
        <View style={{ flexDirection: 'row' }}>
          {Array.from({ length: period.days }, (_, i) => {
            const d = addDays(period.start, i);
            const b = here.find((x) => dayKey(x.date) === dayKey(d));
            const today = dayKey(d) === dayKey(now);
            return (
              <View key={i} style={{ flex: 1, alignItems: 'center', gap: 5 }}>
                <View style={{ width: '80%', height: 76, borderRadius: 10, backgroundColor: c.line }}>{b && <Mark i={i} icon={b.bill.icon} paid={b.paid} />}</View>
                <View style={[s.center, { width: 22, height: 22, borderRadius: 11, backgroundColor: today ? c.tile : 'transparent' }]}>{(period.days <= 16 || today || (i % 5 === 0 && Math.abs(daysBetween(d, now)) > 1)) && <T t="tab" color={today ? '#FFFFFF' : c.slateDeep} allowFontScaling={false} numberOfLines={1} style={{ width: 24, textAlign: 'center' }}>{d.getDate()}</T>}</View>
              </View>
            );
          })}
        </View>
      </Card>
      <Section i={2} title="Coming up"><Card pad={4} style={{ paddingHorizontal: 16 }}>{next.map((b, i) => <Animated.View key={b.bill.id} layout={layout}><BillRow bill={b.bill} date={b.date} last={i === next.length - 1} note={hasJob && b.date > period.end ? 'Next cutoff' : undefined} /></Animated.View>)}</Card></Section>
    </>
  );
}

function Subscriptions({ data, now, period }: { data: Data; now: Date; period: Period }) {
  const list = upcoming(data.bills.filter((b) => b.sub), period, now);
  const month = list.reduce((n, x) => n + perMonth(x.bill), 0);
  if (!list.length)
    return (
      <Card i={2} style={{ alignItems: 'center', gap: 10, paddingVertical: 28 }}>
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 6 }}>{POPULAR_SUBS.slice(0, 5).map((n) => <ServiceTile key={n} service={n} icon="repeat" />)}</View>
        <T t="title" center>Which ones do you pay for?</T>
        <T t="sub" c="slateDeep" center>See what they cost together, and get a reminder {REMIND_DAYS} days before each one renews.</T>
        <Button label="Add a subscription" kind="soft" onPress={() => router.push('/sub/choose')} style={{ alignSelf: 'stretch', marginTop: 6 }} />
      </Card>
    );
  return (
    <>
      <Card i={1} style={{ gap: 2 }}>
        <T t="subStrong" c="slateDeep">{list.length === 1 ? '1 subscription costs' : `${list.length} subscriptions cost`}</T>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6 }}><Rolling t="large" value={peso(Math.round(month))} /><T c="slateDeep" style={{ paddingBottom: 5 }}>a month</T></View>
        <T t="foot" c="slateDeep">That is {peso(Math.round(month * 12))} a year.{data.settings.jobs.length > 0 && ' Each one is set aside in the cutoff when it renews.'}</T>
      </Card>
      <Section i={2} title="Next to renew"><Card pad={4} style={{ paddingHorizontal: 16 }}>{list.map((b, i) => <Animated.View key={b.bill.id} layout={layout}><BillRow bill={b.bill} date={b.date} last={i === list.length - 1} /></Animated.View>)}</Card></Section>
      <Button kind="soft" label="Add a subscription" onPress={() => router.push('/sub/choose')} />
    </>
  );
}

function Installments({ data, now, period }: { data: Data; now: Date; period: Period }) {
  const all = data.bills.filter((b) => b.parts);
  const list = upcoming(all, period, now);
  const done = all.filter((b) => !partsLeft(b));
  if (!all.length) return <Empty icon="bag" title="Paying for something monthly?" text={`Add a phone, a motorcycle or a loan. Capsy counts the payments that are left, and reminds you ${REMIND_DAYS} days before each one.`} action="Add an installment" onAction={() => router.push('/part/new')} />;
  return (
    <>
      <Card i={1} style={{ gap: 2 }}>
        <T t="sub" c="slateDeep">{!list.length ? 'Everything is paid off' : list.length === 1 ? '1 installment costs' : `${list.length} installments cost`}</T>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6 }}><Rolling t="large" value={peso(list.reduce((n, x) => n + x.bill.amount, 0))} /><T t="sub" c="slateDeep" style={{ paddingBottom: 5 }}>a month</T></View>
        <T t="foot" c="slateDeep">{peso(list.reduce((n, x) => n + partsLeft(x.bill) * x.bill.amount, 0))} left to pay in all.</T>
      </Card>
      {list.length > 0 && <Section i={2} title="Next to pay"><View style={{ gap: 10 }}>{list.map((b) => <Card key={b.bill.id}><PartRow bill={b.bill} date={b.date} /></Card>)}</View></Section>}
      {done.length > 0 && <Section i={3} title="Paid off"><View style={{ gap: 10 }}>{done.map((b) => <Card key={b.id}><PartRow bill={b} /></Card>)}</View></Section>}
      <Button kind="soft" label="Add an installment" onPress={() => router.push('/part/new')} />
    </>
  );
}

const COUNT = ['None', 'One', 'Both', 'All three', 'All four', 'All five', 'All six', 'All seven', 'All eight'];
function Budgets({ data, now }: { data: Data; now: Date }) {
  const c = useColors();
  const sum = useSummary();
  const list = (Object.entries(data.settings.budgets) as [CategoryId, number][]).map(([id, budget]) => ({ ...categoryFor(id), budget, spent: sum.byCategory[id] ?? 0 }));
  if (!list.length) return <Empty icon="tag" title="Give each category a limit" text="Start from a ready-made budget, or make a preset of your own." action="Add a budget" onAction={() => router.push('/budget/add')} />;
  const day = daysBetween(sum.period.start, now) + 1;
  const pace = day / sum.period.days;
  const fast = list.filter((x) => x.spent > x.budget * pace);
  const title = !fast.length ? (list.length === 1 ? `${list[0].name} is on pace` : `${COUNT[list.length] ?? `All ${list.length}`} are on pace`) : fast.length === 1 ? `${fast[0].name} is ahead of pace` : `${fast.length} are ahead of pace`;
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

function Goals({ data }: { data: Data }) {
  const c = useColors();
  if (!data.goals.length) return <Empty icon="target" title="What are you saving for?" text="Pick a goal and the wallet you save it in. Capsy follows the balance for you." action="Start a goal" onAction={() => router.push('/goal/new')} />;
  const list = data.goals.map((g) => ({ g, have: Math.max(0, goalBalance(g, data.wallets, data.entries)) }));
  const near = list.filter((x) => x.have < x.g.target).sort((a, b) => a.g.target - a.have - (b.g.target - b.have))[0];
  return (
    <>
      <Animated.View entering={enter(0)} style={{ paddingHorizontal: 4, gap: 2 }}><T t="title">{near ? `${near.g.name} is ${peso(near.g.target - near.have)} away` : 'Every goal is reached'}</T><T t="sub" c="slateDeep">Goals follow your wallet balances.</T></Animated.View>
      {list.map(({ g, have }, i) => (
        <Card key={g.id} i={i + 1} pad={0}>
          <Press scale={0.98} onPress={() => router.push(`/goal/${g.id}`)} style={{ padding: 16, gap: 14 }}>
            <View style={s.row}>
              <GoalTile goal={g} />
              <View style={{ flex: 1 }}><T t="headline" numberOfLines={1}>{g.name}</T><T t="foot" c="slateDeep" numberOfLines={1}>{labelOf(data.wallets, g.walletId) ?? 'All wallets'}</T></View>
              <Icon name="right" size={15} color={c.slate} />
            </View>
            <Bar value={have / g.target} height={26} color={c.main} bg={c.tint} delay={150 + i * 80} />
            <View style={s.between}><T t="footStrong">{peso(have)} of {peso(g.target)}</T><T t="foot" c="slateDeep">{have < g.target ? `${peso(g.target - have)} to go` : 'Goal reached'}</T></View>
          </Press>
        </Card>
      ))}
      <Button kind="soft" label="Start a goal" onPress={() => router.push('/goal/new')} />
    </>
  );
}

const TABS = ['Bills', 'Subscriptions', 'Installments', 'Budgets', 'Goals'] as const;
type Tab = (typeof TABS)[number];
const ADD = {
  Bills: { label: 'Add a bill', to: '/bill' },
  Subscriptions: { label: 'Add a subscription', to: '/sub/choose' },
  Installments: { label: 'Add an installment', to: '/part/new' },
  Budgets: { label: 'Add a budget', to: '/budget/add' },
  Goals: { label: 'Start a goal', to: '/goal/new' },
} as const;
export default function Plan() {
  const data = useData();
  const now = useNow();
  const sum = useSummary();
  const { tab: wanted } = useLocalSearchParams<{ tab?: Tab }>();
  const [tab, show] = useState<Tab>(wanted ?? 'Bills');
  // Home opens this page on bills or goals. Choosing another part here clears that, so the same link works again.
  useEffect(() => { if (wanted) show(wanted); }, [wanted]);
  const setTab = (t: Tab) => { show(t); router.setParams({ tab: undefined }); };
  return (
    <Screen tab title="Plan" right={<Round icon="plus" label={ADD[tab].label} onPress={() => router.push(ADD[tab].to)} />}>
      <Segmented fit items={TABS.map((v) => ({ value: v, label: v }))} value={tab} onChange={setTab} />
      <View key={tab} style={{ gap: 16 }}>{tab === 'Bills' ? <Bills data={data} now={now} period={sum.period} /> : tab === 'Subscriptions' ? <Subscriptions data={data} now={now} period={sum.period} /> : tab === 'Installments' ? <Installments data={data} now={now} period={sum.period} /> : tab === 'Budgets' ? <Budgets data={data} now={now} /> : <Goals data={data} />}</View>
    </Screen>
  );
}
