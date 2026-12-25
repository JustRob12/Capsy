import { router } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { Icon } from '@/components/icon';
import { Bar, Card, Empty, Round, Row, s, Screen, T } from '@/components/ui';
import { SOFT } from '@/motion';
import { inPeriod, isEveryday, mainJob, periodWord, previousPeriod, type Period } from '@/domain/budget';
import { categoryFor } from '@/domain/catalog';
import { addDays, daysBetween, shortDate, startOfDay } from '@/domain/dates';
import { peso, short } from '@/domain/money';
import type { CategoryId } from '@/domain/types';
import { useData, useNow, useSummary } from '@/store';
import { useColors } from '@/theme';

function Column({ value, max, label, now, i }: { value: number; max: number; label: string; now: boolean; i: number }) {
  const c = useColors();
  const h = useSharedValue(0);
  useEffect(() => { h.set(withDelay(120 + i * 70, withSpring(Math.max(10, (value / max) * 124), SOFT))); }, [value, max, i, h]);
  const a = useAnimatedStyle(() => ({ height: h.value }));
  return (
    <View accessible accessibilityLabel={`${label}, ${peso(value)}`} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
      <T t="footStrong" c={now ? 'deep' : 'slateDeep'} allowFontScaling={false}>{short(value)}</T>
      <Animated.View style={[{ width: 38, maxWidth: '100%', borderRadius: 13, backgroundColor: now ? c.main : c.line }, a]} />
      <T t="tab" c="slateDeep" allowFontScaling={false} numberOfLines={1}>{label}</T>
    </View>
  );
}

export default function Insights() {
  const c = useColors();
  const data = useData();
  const now = useNow();
  const sum = useSummary();
  const job = mainJob(data.settings);
  const word = periodWord(data.settings);
  const spend = data.entries.filter(isEveryday);
  const spentIn = (p: Period) => spend.reduce((n, e) => (inPeriod(e.date, p) ? n + e.amount : n), 0);
  const list = [{ p: sum.period, value: sum.spent }];
  for (let p = previousPeriod(sum.period, job), i = 0; i < 5; i++, p = previousPeriod(p, job)) {
    const value = spentIn(p);
    if (!value) break;
    list.unshift({ p, value });
  }
  const last = list.length > 1 ? list[list.length - 2].p : undefined;
  const upTo = last && addDays(last.start, Math.min(last.days - 1, daysBetween(sum.period.start, startOfDay(now))));
  const then = last && upTo ? spend.reduce((n, e) => (inPeriod(e.date, { ...last, end: upTo }) ? n + e.amount : n), 0) : 0;
  const diff = sum.spent - then;
  const title = !last ? `Your first ${word} so far` : Math.abs(diff) < 1 ? `Same as this point last ${word}` : `${peso(Math.abs(diff))} ${diff < 0 ? 'less' : 'more'} than this point last ${word}`;
  const cats = (Object.entries(sum.byCategory) as [CategoryId, number][]).sort((a, b) => b[1] - a[1]);
  const tones = [c.main, c.soft, c.slate, c.tile];
  const max = Math.max(1, ...list.map((x) => x.value));
  return (
    <Screen tab title="Insights" right={<Round icon="clock" label="History" onPress={() => router.push('/history')} />}>
      {!spend.length ? <Empty icon="chart" title="Nothing to compare yet" text="Log a few expenses and Capsy shows where your money goes." action="Add an expense" onAction={() => router.push('/add')} /> : (
        <>
          <Card i={0} style={{ gap: 18 }}>
            <View style={{ gap: 2 }}><T t="title">{title}</T><T t="sub" c="slateDeep">{sum.hasJob ? 'Everyday spending, by payday period' : 'Everyday spending, by month'}</T></View>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 172, gap: 6 }}>{list.map((x, i) => <Column key={x.p.key} i={i} value={x.value} max={max} now={i === list.length - 1} label={i === list.length - 1 ? 'Now' : shortDate(x.p.start)} />)}</View>
          </Card>
          {cats.length > 0 && (
            <Card i={1} style={{ gap: 14 }}>
              <T t="headline">Where {peso(sum.spent)} went</T>
              {cats.map(([id, n], i) => (
                <View key={id} style={[s.row, { gap: 14 }]}>
                  <View style={[s.center, { width: 26 }]}><Icon name={categoryFor(id).icon} size={21} color={c.main} /></View>
                  <View style={{ flex: 1, gap: 6 }}><View style={s.between}><T t="subStrong">{categoryFor(id).name}</T><T t="sub" c="slateDeep">{peso(n)}, {Math.round((n / sum.spent) * 100)}%</T></View><Bar value={n / cats[0][1]} color={tones[Math.min(i, 3)]} height={10} delay={200 + i * 80} /></View>
                </View>
              ))}
            </Card>
          )}
        </>
      )}
      <Card i={2} pad={4} style={{ paddingHorizontal: 16 }}>
        <Row icon="chart" title="Next 30 days" sub="See your balance ahead of time" chevron onPress={() => router.push('/forecast')} />
        <Row icon="clock" title="History" sub={`${data.entries.length} ${data.entries.length === 1 ? 'entry' : 'entries'} so far`} chevron last onPress={() => router.push('/history')} />
      </Card>
    </Screen>
  );
}
