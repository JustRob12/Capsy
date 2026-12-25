import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useIsFocused } from 'expo-router/react-navigation';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BillRow } from '@/components/bill-row';
import { DayBars } from '@/components/day-bars';
import { EntryRow } from '@/components/entry-row';
import { Icon } from '@/components/icon';
import { Kin } from '@/components/kin';
import { Sheet } from '@/components/sheet';
import { Button, Card, enter, Fade, LightStatus, Press, Rolling, Round, Row, s, Section, SOFT, T, TAB_SPACE } from '@/components/ui';
import { billsIn, nextPayday, periodFor, previousPeriod } from '@/domain/budget';
import { clock, dayKey, longDate } from '@/domain/dates';
import { peso } from '@/domain/money';
import { refreshNow, useData, useNow, useStore, useSummary } from '@/store';
import { alpha, useColors } from '@/theme';

function Part({ share, color, i }: { share: number; color: string; i: number }) {
  const g = useSharedValue(0.01);
  useEffect(() => { g.set(withDelay(250 + i * 90, withSpring(Math.max(0.01, share), SOFT))); }, [share, i, g]);
  const a = useAnimatedStyle(() => ({ flexGrow: Math.max(0.01, g.value) }));
  return <Animated.View style={[{ flexBasis: 6, height: 16, borderRadius: 6, backgroundColor: color }, a]} />;
}

export default function Home() {
  const c = useColors();
  const inset = useSafeAreaInsets();
  const { height, width } = useWindowDimensions();
  const focused = useIsFocused();
  const data = useData();
  const now = useNow();
  const sum = useSummary();
  const [open, setOpen] = useState<string>();
  const { settings, bills, entries, goals, wallets } = data;
  const [show, setShow] = useState(!settings.hideBalances);
  const today = dayKey(now);
  const fresh = !entries.some((e) => e.kind === 'expense');
  const due = billsIn(bills, sum.period).filter((b) => !b.paid);
  const hour = now.getHours();
  const hello = fresh ? 'Welcome' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const pace = Math.floor((sum.income - sum.bills - sum.goals) / sum.period.days);
  const level = sum.income ? Math.max(0, sum.left) / Math.max(1, sum.income - sum.bills - sum.goals) : 0;
  const over = sum.left < 0;
  const day = sum.byDay.find((d) => d.key === open);
  const last = previousPeriod(sum.period, settings);
  const recap = settings.reminders.recap && settings.recapSeen !== last.key && !!settings.startedAt && new Date(settings.startedAt) <= last.start && entries.some((e) => new Date(e.date) < sum.period.start);
  useEffect(refreshNow, [focused]);
  const parts = [
    { name: 'Bills', value: sum.bills, color: c.tile },
    { name: 'Goals', value: sum.goals, color: c.slate },
    { name: 'Spent', value: sum.spent, color: c.soft },
    { name: over ? 'Over' : 'Left', value: Math.abs(sum.left), color: over ? c.overFill : c.main },
  ];
  const lift = { boxShadow: c.dark ? undefined : '0 4px 16px rgba(26,28,30,0.06)' };

  return (
    <View style={{ flex: 1, backgroundColor: c.home }}>
      <LightStatus />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: TAB_SPACE + inset.bottom }}>
        <View style={{ position: 'absolute', left: 0, right: 0, top: -600, height: 602, backgroundColor: c.main }} />
        <LinearGradient colors={[c.main, c.main, c.middle, c.home, c.home]} locations={[0, 0.25, 0.41, 0.6, 1]} start={{ x: 0.55, y: 0 }} end={{ x: 0.45, y: 1 }} style={{ position: 'absolute', left: 0, right: 0, top: 0, height: Math.max(800, height) }} />
        <View style={{ paddingTop: inset.top + 8, paddingHorizontal: 16, gap: 14 }}>
          <Animated.View entering={enter(0)} style={[s.between, { gap: 8, paddingLeft: 4 }]}>
            <T color="#FFFFFF" style={{ flex: 1 }} numberOfLines={1}>{hello}, {settings.name || 'friend'}</T>
            <Round icon="bell" label="Reminders" color="#FFFFFF" bg={alpha('#FFFFFF', 0.24)} onPress={() => router.push('/settings/reminders')} />
            <Round icon="person" label="Settings" color="#FFFFFF" bg={alpha('#FFFFFF', 0.24)} onPress={() => router.push('/settings')} />
          </Animated.View>

          <View>
            <Animated.View entering={enter(1)} style={{ paddingLeft: 4, paddingBottom: 16, minHeight: 112 }}>
              <T t="subStrong" color="#FFFFFF">{over ? 'Over your plan until payday' : 'Safe to spend until payday'}</T>
              <Press silent={!settings.hideBalances} disabled={!settings.hideBalances} onPress={() => setShow(!show)} accessibilityLabel={show ? 'Hide amounts' : 'Show amounts'}>
                <Rolling value={peso(Math.abs(sum.left))} color="#FFFFFF" hidden={!show} fit={width - 190} />
              </Press>
              <T t="subStrong" color="#FFFFFF">{!show ? 'Tap the amount to show it' : over ? `Payday is ${longDate(nextPayday(sum.period))}` : `${peso(sum.perDay)} a day for ${sum.daysLeft} ${sum.daysLeft === 1 ? 'day' : 'days'}`}</T>
            </Animated.View>
            <Animated.View entering={FadeIn.delay(200).duration(400)} style={{ position: 'absolute', right: -2, bottom: -3 }}>
              <Kin size={142} onColor pose={fresh ? 'happy' : over || level < 0.12 ? 'low' : hour >= 22 || hour < 5 ? 'sleep' : 'wave'} level={level} day={now.getDate()} still={!focused} />
            </Animated.View>
          </View>

          <Card i={2} style={[lift, { marginTop: -14, paddingBottom: 10, paddingHorizontal: 13 }]}>
            <DayBars days={sum.byDay} active={today} onDay={setOpen} />
          </Card>

          {recap && (
            <Card i={3} pad={4} style={[lift, { paddingHorizontal: 16 }]}>
              <Row icon="sparkles" title="Your payday recap is ready" sub="See how the last cutoff went" last chevron onPress={() => router.push('/recap')} />
            </Card>
          )}

          {fresh ? (
            <>
              <Card i={3} style={[lift, { gap: 10, paddingTop: 20 }]}>
                <T t="title">Log your first expense</T>
                <T t="sub" c="slateDeep">Each entry fills in its day above, so you can see your pace at a glance.</T>
                <Button label="Add an expense" onPress={() => router.push('/add')} style={{ marginTop: 4 }} />
              </Card>
              <Card i={4} pad={4} style={[lift, { paddingHorizontal: 16 }]}>
                {!wallets.length && <Row icon="card" title="Add a wallet" sub="Bank, e-bank or cash" onPress={() => router.push('/wallet/choose')} />}
                <Row icon="calendar" title="Add your bills" sub="Set them aside on payday" onPress={() => router.push('/bill')} />
                <Row icon="target" title="Start a goal" sub="Save a little each payday" last onPress={() => router.push('/goal/new')} />
              </Card>
            </>
          ) : (
            <>
              <Card i={3} style={[lift, { gap: 14 }]}>
                <Press scale={0.98} style={s.between} onPress={() => router.push('/forecast')}>
                  <T t="headline">Where {show ? peso(sum.income) : 'it'} goes</T>
                  <Icon name="right" size={15} color={c.slateDeep} />
                </Press>
                <View style={{ flexDirection: 'row', gap: 3 }}>{parts.map((p, i) => <Part key={i} i={i} share={p.value / Math.max(1, sum.income)} color={p.color} />)}</View>
                <View style={{ flexDirection: 'row' }}>
                  {parts.map((p) => (
                    <View key={p.name} style={{ flex: 1, gap: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: p.color }} /><T t="foot" c="slateDeep">{p.name}</T></View>
                      <T t="subStrong" numberOfLines={1} adjustsFontSizeToFit>{show ? peso(p.value) : '••••'}</T>
                    </View>
                  ))}
                </View>
              </Card>
              <Section i={4} title={due.length ? 'Due before payday' : 'Bills'} action={due.length ? 'See all' : undefined} onAction={() => router.navigate('/plan')}>
                <Card pad={4} style={[lift, { paddingHorizontal: 16 }]}>
                  {due.length ? due.map((b, i) => <BillRow key={b.bill.id} bill={b.bill} date={b.date} last={i === due.length - 1} />)
                    : <Row icon="checkCircle" title={bills.length ? 'All bills are paid' : 'Add your bills'} sub={bills.length ? 'Nothing else is due before payday' : 'Set them aside on payday'} last onPress={bills.length ? undefined : () => router.push('/bill')} />}
                </Card>
              </Section>
              {!goals.length && <Card pad={4} i={5} style={[lift, { paddingHorizontal: 16 }]}><Row icon="target" title="Start a goal" sub="Save a little each payday" last chevron onPress={() => router.push('/goal/new')} /></Card>}
            </>
          )}
        </View>
      </ScrollView>
      <Fade color={c.home} height={TAB_SPACE + inset.bottom + 10} />

      <Sheet open={!!day} onClose={() => setOpen(undefined)} title={day && longDate(day.date)} sub={day && (day.spent === 0 ? (day.date > now ? 'This day is still ahead' : 'Nothing spent') : `${peso(day.spent)} spent, ${peso(Math.abs(day.spent - pace))} ${day.spent > pace ? 'over' : 'under'} the daily pace`)}>
        {day && (
          <>
            <DayBars days={sum.byDay} strong={open} active={open} height={72} onDay={setOpen} />
            {day.entries.length > 0 && (
              <ScrollView style={{ maxHeight: 230 }} showsVerticalScrollIndicator={false}>
                {day.entries.map((e, i) => <EntryRow key={e.id} entry={e} note={clock(new Date(e.date))} plain last={i === day.entries.length - 1} />)}
              </ScrollView>
            )}
            {day.key <= today && <Button kind="soft" label="Add to this day" onPress={() => { setOpen(undefined); router.push({ pathname: '/add', params: { day: day.key } }); }} />}
          </>
        )}
      </Sheet>
    </View>
  );
}
