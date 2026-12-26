import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BillTile } from '@/components/bill-tile';
import { DayBars } from '@/components/day-bars';
import { EntryRow } from '@/components/entry-row';
import { HomeGroups } from '@/components/home-groups';
import { Icon } from '@/components/icon';
import { Kin } from '@/components/kin';
import { KIN_SCALE, STAGE } from '@/components/kin-play';
import { KinStage } from '@/components/kin-stage';
import { dismiss } from '@/components/overlays';
import { StreakDays } from '@/components/streak-days';
import { Sheet } from '@/components/sheet';
import { Button, Card, cheer, enter, Fade, LightStatus, Press, Rolling, Round, Row, s, Segmented, T, TAB_SPACE } from '@/components/ui';
import { SOFT } from '@/motion';
import { billsIn, daysOf, dueSoon, jobKey, mainJob, nextPayday, nextPays, previousPeriod, totalNote, totals, type Summary } from '@/domain/budget';
import { addDays, clock, dayKey, daysBetween, dueWords, fromKey, inDays, longDate, MONTHS, shortDate } from '@/domain/dates';
import { useData, useMoney, useNow, useStore, useStreak, useSummary } from '@/store';
import { alpha, TYPE, useColors } from '@/theme';

function Part({ share, color, i }: { share: number; color: string; i: number }) {
  const g = useSharedValue(0.01);
  useEffect(() => { g.set(withDelay(250 + i * 90, withSpring(Math.max(0.01, share), SOFT))); }, [share, i, g]);
  const a = useAnimatedStyle(() => ({ flexGrow: Math.max(0.01, g.value) }));
  return <Animated.View style={[{ flexBasis: 6, height: 16, borderRadius: 6, backgroundColor: color }, a]} />;
}

/** Amounts side by side, each with the color it has in the bar or the chart. */
function Figures({ list, money }: { list: { name: string; value: number; color: string }[]; money: (n: number) => string }) {
  return (
    <View style={{ flexDirection: 'row' }}>
      {list.map((p) => (
        <View key={p.name} style={{ flex: 1, gap: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: p.color }} /><T t="foot" c="slateDeep">{p.name}</T></View>
          <T t="subStrong" numberOfLines={1} adjustsFontSizeToFit>{money(p.value)}</T>
        </View>
      ))}
    </View>
  );
}

/** Every step from pay to the daily amount, with the person's own numbers. */
function How({ sum, money, onDone }: { sum: Summary; money: (n: number) => string; onDone: () => void }) {
  const c = useColors();
  const now = useNow();
  const settings = useStore((x) => x.settings);
  const { period: p } = sum;
  const payday = nextPayday(p);
  const over = sum.left < 0;
  const minus = (n: number) => (n ? `−${money(n)}` : money(0));
  const lines = [
    [`Pay on ${shortDate(p.start)}`, money(sum.pay)],
    ...(sum.extra ? [['Other money in', money(sum.extra)]] : []),
    ...(sum.carried > 0 ? [['Left from last cutoff', money(sum.carried)]] : sum.carried < 0 ? [['Days before you joined', minus(-sum.carried)]] : []),
    ['Bills until payday', minus(sum.bills)],
    ['Already spent', minus(sum.spent)],
  ];
  const main = mainJob(settings);
  const coming = nextPays(settings, now).filter((x) => x.job.id !== main.id && x.date < payday);
  return (
    <>
      <View>
        {lines.map(([name, value]) => <View key={name} style={[s.between, { minHeight: 46, borderBottomWidth: 0.5, borderBottomColor: c.line }]}><T>{name}</T><T t="amount">{value}</T></View>)}
        <View style={[s.between, { minHeight: 54 }]}><T t="headline">{over ? 'Over your plan' : 'Safe to spend'}</T><T t="title" c={over ? 'over' : 'deep'}>{money(Math.abs(sum.left))}</T></View>
      </View>
      <View style={{ backgroundColor: c.tint, borderRadius: 20, padding: 16, gap: 2 }}>
        <T t="headline">{over ? 'Nothing left for each day' : `${money(sum.left)} ÷ ${sum.daysLeft} ${sum.daysLeft === 1 ? 'day' : 'days'} = ${money(sum.perDay)} a day`}</T>
        <T t="sub" c="slateDeep">Counts today until {shortDate(p.end)}. Payday is {shortDate(payday)}.</T>
      </View>
      <T t="foot" c="slateDeep">{coming.map((x) => `Your ${money(x.job.takeHome)} from ${x.job.name} is added on ${shortDate(x.date)}, the day it arrives. `).join('')}Goals and transfers do not change this amount, because goals only follow your wallet balances.</T>
      <Button label="Got it" onPress={onDone} />
    </>
  );
}

export default function Home() {
  const c = useColors();
  const inset = useSafeAreaInsets();
  const { height, width } = useWindowDimensions();
  const data = useData();
  const now = useNow();
  const sum = useSummary();
  const streak = useStreak();
  const { hidden, money, toggle } = useMoney();
  const [open, setOpen] = useState<string>();
  const [sheet, setSheet] = useState<'how' | 'first'>();
  const { settings, bills, entries, wallets } = data;
  const today = dayKey(now);
  const fresh = !settings.active.length && !entries.some((e) => e.kind === 'expense');
  const due = billsIn(bills, sum.period).filter((b) => !b.paid);
  const soon = settings.reminders.bills ? dueSoon(bills, sum.period, now) : [];
  const hour = now.getHours();
  const hello = fresh ? 'Welcome' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const pace = Math.floor((sum.income - sum.bills) / sum.period.days);
  const { hasJob } = sum;
  const over = hasJob && sum.left < 0;
  const total = !hasJob || settings.homeView === 'total';
  const all = totals(wallets, entries);
  // Without a payday there is nothing to count down to, so the chart looks back instead.
  const days = useMemo(() => (hasJob ? sum.byDay : daysOf(entries, addDays(fromKey(today), -14), 15)), [hasJob, sum.byDay, entries, today]);
  const day = days.find((d) => d.key === open);
  const job = mainJob(settings);
  const last = previousPeriod(sum.period, job);
  // A job that was just added has no full cutoff to look back on yet.
  const recap = hasJob && settings.paydaysDone.includes(jobKey(job, last.key)) && settings.reminders.recap && settings.recapSeen !== last.key && !!settings.startedAt && new Date(settings.startedAt) <= last.start && entries.some((e) => new Date(e.date) < sum.period.start);
  const pays = nextPays(settings, now).slice(0, 4);

  const first = () => { dismiss(); cheer(); setSheet('first'); useStore.getState().set({ streakSeen: today }); };
  const close = () => setSheet(undefined);

  const parts = [
    { name: 'Bills', value: sum.bills, color: c.tile },
    { name: 'Spent', value: sum.spent, color: c.soft },
    { name: over ? 'Over' : 'Left', value: Math.abs(sum.left), color: over ? c.overFill : c.main },
  ];
  const month = [
    { name: 'Came in', value: sum.extra, color: c.dark ? '#4DB87F' : '#3DAA6D' },
    { name: 'Spent', value: sum.spent, color: c.soft },
    { name: 'Bills left', value: due.reduce((n, b) => n + b.bill.amount, 0), color: c.tile },
  ];
  const lift = { boxShadow: c.dark ? undefined : '0 4px 16px rgba(26,28,30,0.06)' };
  const until = shortDate(nextPayday(sum.period));
  const room = { maxWidth: width - 164 };
  const NextPay = pays.length > 0 && (
    <Card i={fresh ? 4 : 3} pad={0} style={lift}>
      <View style={[s.between, { paddingHorizontal: 16, paddingTop: 14 }]}><T t="headline">Next payday</T><Press hitSlop={12} onPress={() => (pays.length === 1 ? router.push({ pathname: '/payday', params: { job: pays[0].job.id } }) : router.push('/settings/paydays'))}><T t="subStrong" c="deep">Change</T></Press></View>
      <View style={{ paddingHorizontal: 16, paddingBottom: 4 }}>
        {pays.map(({ job: j, date }, i) => (
          <Row key={j.id} tile={<View style={[s.center, { width: 44, height: 44, borderRadius: 14, backgroundColor: c.tint }]}><T t="title" c="deep" allowFontScaling={false}>{date.getDate()}</T></View>} title={j.name} sub={longDate(date)} right={money(j.takeHome)} note={inDays(daysBetween(now, date))} last={i === pays.length - 1} onPress={() => router.push({ pathname: '/payday', params: { job: j.id } })} />
        ))}
      </View>
    </Card>
  );

  const AddJob = !hasJob && (
    <Card i={4} pad={4} style={[lift, { paddingHorizontal: 16 }]}><Row icon="briefcase" title="Got a job or regular pay?" sub="Add it to see what is safe to spend" last chevron onPress={() => router.push('/settings/job')} /></Card>
  );

  const Groups = <HomeGroups data={data} now={now} period={sum.period} money={money} style={lift} />;

  return (
    <View style={{ flex: 1, backgroundColor: c.home }}>
      <LightStatus />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: TAB_SPACE + inset.bottom }}>
        <View style={{ position: 'absolute', left: 0, right: 0, top: -600, height: 602, backgroundColor: c.main }} />
        <LinearGradient colors={[c.main, c.main, c.middle, c.home, c.home]} locations={[0, 0.25, 0.41, 0.6, 1]} start={{ x: 0.55, y: 0 }} end={{ x: 0.45, y: 1 }} style={{ position: 'absolute', left: 0, right: 0, top: 0, height: Math.max(800, height) }} />
        <View style={{ paddingTop: inset.top + 8, paddingHorizontal: 16, gap: 14 }}>
          <Animated.View entering={enter(0)} style={[s.between, { gap: 8, paddingLeft: 4 }]}>
            <T color="#FFFFFF" style={{ flex: 1 }} numberOfLines={1}>{hello}, {settings.name || 'friend'}</T>
            <Press onPress={() => router.push('/streak')} accessibilityLabel={`Your streak, ${streak.count} ${streak.count === 1 ? 'day' : 'days'}`} hitSlop={6} style={[s.center, { flexDirection: 'row', gap: 6, height: 44, borderRadius: 22, paddingHorizontal: 14, backgroundColor: alpha('#FFFFFF', 0.24) }]}><Icon name="flame" size={18} color="#FFFFFF" /><T t="headline" color="#FFFFFF" allowFontScaling={false}>{streak.count}</T></Press>
            <View>
              <Round icon="bell" label={soon.length ? `Notifications, ${soon.length} due soon` : 'Notifications'} color="#FFFFFF" bg={alpha('#FFFFFF', 0.24)} onPress={() => router.push('/notices')} />
              {soon.length > 0 && <View pointerEvents="none" style={[s.center, { position: 'absolute', right: -3, top: -3, minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, backgroundColor: '#FFFFFF' }]}><T t="tab" color="#232526" allowFontScaling={false}>{soon.length}</T></View>}
            </View>
            <Round icon="person" label="Settings" color="#FFFFFF" bg={alpha('#FFFFFF', 0.24)} onPress={() => router.push('/settings')} />
          </Animated.View>

          {hasJob && (
            <Animated.View entering={enter(1)} style={{ width: 226 }}>
              <Segmented fit onColor items={[{ value: 'spend', label: 'Safe to spend' }, { value: 'total', label: 'Total money' }]} value={settings.homeView} onChange={(homeView) => useStore.getState().set({ homeView })} />
            </Animated.View>
          )}

          <View>
            {/* Tall enough that the capsule stays below the buttons above it. */}
            <Animated.View entering={enter(1)} style={{ paddingLeft: 4, paddingBottom: 14, minHeight: STAGE.above * KIN_SCALE + 2, justifyContent: 'center', alignItems: 'flex-start' }}>
              <Press onPress={toggle} hitSlop={10} accessibilityLabel={hidden ? 'Show amounts' : 'Hide amounts'} style={[s.row, room, { gap: 7 }]}><T t="subStrong" color="#FFFFFF" numberOfLines={1} adjustsFontSizeToFit style={{ flexShrink: 1 }}>{total ? (hasJob ? 'In all your wallets' : 'Total in your wallets') : `${over ? 'Over your plan until' : 'Until'} ${until}`}</T><Icon name={hidden ? 'eyeOff' : 'eye'} size={18} color="#FFFFFF" /></Press>
              <View style={{ minHeight: TYPE.display.lineHeight, justifyContent: 'center' }}><Rolling value={money(total ? all.net : Math.abs(sum.left))} color="#FFFFFF" hidden={hidden} fit={width - 192} /></View>
              {total ? (
                <Press onPress={() => (wallets.length ? router.navigate('/wallets') : router.push('/wallet/choose'))} hitSlop={10} style={room}><T t="subStrong" color="#FFFFFF" numberOfLines={1} adjustsFontSizeToFit>{wallets.length ? totalNote(all, wallets.length, money) : 'Add a wallet to start'}</T></Press>
              ) : (
                <Press onPress={() => setSheet('how')} hitSlop={10} accessibilityLabel="How safe to spend works" style={[s.row, room, { gap: 7 }]}><T t="subStrong" color="#FFFFFF" numberOfLines={1} adjustsFontSizeToFit style={{ flexShrink: 1 }}>{over ? 'See what went into it' : `${money(sum.perDay)} a day for ${sum.daysLeft} ${sum.daysLeft === 1 ? 'day' : 'days'}`}</T><Icon name="help" size={16} color="#FFFFFF" /></Press>
              )}
            </Animated.View>
            <KinStage over={over} hidden={hidden} today={today} onFirst={first}>
            <Card i={2} style={[lift, { paddingBottom: 10, paddingHorizontal: 13 }]}>
              <DayBars days={days} active={today} onDay={setOpen} money={money} />
            </Card>
            </KinStage>
          </View>

          {soon.length > 0 && (
            <Card i={3} pad={4} style={[lift, { paddingHorizontal: 16 }]}>
              <Row icon="bell" tile={soon.length === 1 ? <BillTile bill={soon[0].bill} /> : undefined} title={soon.length === 1 ? `${soon[0].bill.name} ${dueWords(daysBetween(now, soon[0].date))}` : `${soon.length} bills are due soon`} sub={soon.length === 1 ? `${money(soon[0].bill.amount)}, ${longDate(soon[0].date)}` : `${soon[0].bill.name} ${dueWords(daysBetween(now, soon[0].date))}`} last chevron onPress={() => router.push('/notices')} />
            </Card>
          )}

          {recap && (
            <Card i={3} pad={4} style={[lift, { paddingHorizontal: 16 }]}>
              <Row icon="sparkles" title="Your payday recap is ready" sub="See how the last cutoff went" last chevron onPress={() => router.push('/recap')} />
            </Card>
          )}

          {fresh ? (
            <>
              <Card i={3} style={[lift, { gap: 10, paddingTop: 20 }]}>
                <T t="title">Your capsule is empty</T>
                <T t="sub" c="slateDeep">Log an expense or income, make a transfer, or start a goal. Your first one starts your streak.</T>
                <Button label="Add an expense" onPress={() => router.push('/add')} style={{ marginTop: 4 }} />
              </Card>
              {NextPay || AddJob}
              {!wallets.length && <Card i={5} pad={4} style={[lift, { paddingHorizontal: 16 }]}><Row icon="card" title="Add a wallet" sub="Bank, e-bank or cash" last chevron onPress={() => router.push('/wallet/choose')} /></Card>}
              {Groups}
            </>
          ) : (
            <>
              {NextPay}
              {hasJob ? (
                <Card i={4} style={[lift, { gap: 14 }]}>
                  <Press scale={0.98} style={s.between} onPress={() => router.push('/forecast')}>
                    <T t="headline">Where {money(sum.income)} goes</T>
                    <Icon name="right" size={15} color={c.slateDeep} />
                  </Press>
                  <View style={{ flexDirection: 'row', gap: 3 }}>{parts.map((p, i) => <Part key={i} i={i} share={p.value / Math.max(1, sum.income)} color={p.color} />)}</View>
                  <Figures list={parts} money={money} />
                </Card>
              ) : (
                <Card i={3} style={[lift, { gap: 12 }]}>
                  <Press scale={0.98} style={s.between} onPress={() => router.navigate('/insights')}>
                    <T t="headline">{MONTHS[now.getMonth()]} so far</T>
                    <Icon name="right" size={15} color={c.slateDeep} />
                  </Press>
                  <Figures list={month} money={money} />
                </Card>
              )}
              {AddJob}
              {Groups}
            </>
          )}
        </View>
      </ScrollView>
      <Fade color={c.home} height={TAB_SPACE + inset.bottom + 10} />

      <Sheet open={!!day} onClose={() => setOpen(undefined)} title={day && longDate(day.date)} sub={day && (day.came ? `${money(day.came)} came in, ${day.spent ? money(day.spent) : 'nothing'} spent` : day.spent === 0 ? (day.date > now ? 'This day is still ahead' : 'Nothing spent') : !hasJob ? `${money(day.spent)} spent` : `${money(day.spent)} spent, ${money(Math.abs(day.spent - pace))} ${day.spent > pace ? 'over' : 'under'} the daily pace`)}>
        {day && (
          <>
            <DayBars days={days} strong={open} active={open} height={72} onDay={setOpen} money={money} />
            {day.entries.length + day.income.length > 0 && (
              <ScrollView style={{ maxHeight: 230 }} showsVerticalScrollIndicator={false}>
                {[...day.income, ...day.entries].map((e, i, all) => <EntryRow key={e.id} entry={e} note={clock(new Date(e.date))} plain={!day.came} last={i === all.length - 1} money={money} />)}
              </ScrollView>
            )}
            {day.key <= today && <Button kind="soft" label="Add to this day" onPress={() => { setOpen(undefined); router.push({ pathname: '/add', params: { day: day.key } }); }} />}
          </>
        )}
      </Sheet>
      <Sheet open={sheet === 'how'} onClose={close} title="How safe to spend works" sub="Your pay, minus everything that is already planned or spent."><How sum={sum} money={money} onDone={close} /></Sheet>
      <Sheet open={sheet === 'first'} onClose={close}>
        <View style={{ alignItems: 'center', gap: 6 }}>
          <Kin size={190} pose="happy" count={streak.count} level={streak.level} />
          <T t="title" center>Your streak has started</T>
          <T c="slateDeep" center>{settings.capsule} fills a little each day you use Capsy. Come back tomorrow for day 2.</T>
        </View>
        <StreakDays from={now} active={settings.active} now={now} />
        <Button label="Nice" onPress={close} />
      </Sheet>
    </View>
  );
}
