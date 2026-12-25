import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { toast } from '@/components/overlays';
import { Button, Card, cheer, Press, Round, Row, s, Screen, Segmented, T } from '@/components/ui';
import { mainJob, movePayday, moveRange, nextPay, summarize } from '@/domain/budget';
import { addDays, dayKey, fromKey, longDate, monthKey, monthYear, shortDate } from '@/domain/dates';
import { peso } from '@/domain/money';
import { useData, useNow, useStore, useSummary } from '@/store';
import { useColors } from '@/theme';

export default function ChangePayday() {
  const c = useColors();
  const params = useLocalSearchParams<{ job?: string }>();
  const data = useData();
  const now = useNow();
  const sum = useSummary();
  const { settings } = data;
  const job = settings.jobs.find((j) => j.id === params.job) ?? mainJob(settings);
  const next = nextPay(job, now);
  const [mode, setMode] = useState<'once' | 'every'>('once');
  const [key, setKey] = useState(dayKey(next));
  const [month, setMonth] = useState(new Date(next.getFullYear(), next.getMonth(), 1));
  if (!job.id) return <Screen title="Change payday" left="close"><T center c="slateDeep">Add a job in Settings first.</T></Screen>;
  const every = mode === 'every';
  const range = moveRange(job, now, every);
  const open = (d: Date) => d >= range.from && d <= range.to;
  const same = key === dayKey(next);
  const moved = same ? job : movePayday(job, fromKey(key), every, now);
  const lands = moved && !same ? nextPay(moved, addDays(range.from, -1)) : next;
  const after = moved && summarize({ ...data, settings: { ...settings, jobs: settings.jobs.map((j) => (j.id === job.id ? moved : j)) } }, now);
  const cells = Array.from({ length: month.getDay() + new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate() }, (_, i) => (i < month.getDay() ? null : addDays(month, i - month.getDay())));
  const turn = (n: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1));
  const [first, last] = [monthKey(range.from), monthKey(range.to)];
  const save = () => {
    if (!moved) return;
    const st = useStore.getState();
    st.saveJob(moved);
    st.catchUp();
    cheer();
    router.back();
    toast(`Payday is now ${shortDate(lands)}`);
  };
  const change = (v: 'once' | 'every') => { setMode(v); if (!(fromKey(key) >= moveRange(job, now, v === 'every').from)) setKey(dayKey(next)); };
  return (
    <Screen title="Change payday" left="close" footer={<Button label="Save payday" disabled={same || !moved} onPress={save} />}>
      <Card i={0} pad={4} style={{ paddingHorizontal: 16 }}><Row icon="briefcase" title={job.name} sub={`Next payday ${shortDate(next)}`} right={peso(job.takeHome)} note="Edit" last chevron onPress={() => router.push({ pathname: '/settings/job', params: { id: job.id } })} /></Card>
      <Segmented items={[{ value: 'once', label: 'Only this one' }, { value: 'every', label: 'Every payday' }]} value={mode} onChange={change} />
      <Card i={1}>
        <View style={[s.between, { paddingLeft: 6, paddingBottom: 6 }]}>
          <T t="headline" style={{ flex: 1 }}>{monthYear(month)}</T>
          <View style={{ opacity: monthKey(month) > first ? 1 : 0.3 }}><Round icon="left" label="Month before" color={c.deep} bg="transparent" onPress={() => monthKey(month) > first && turn(-1)} /></View>
          <View style={{ opacity: monthKey(month) < last ? 1 : 0.3 }}><Round icon="right" label="Month after" color={c.deep} bg="transparent" onPress={() => monthKey(month) < last && turn(1)} /></View>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', minHeight: 294, alignContent: 'flex-start' }}>
          {[...'SMTWTFS'].map((d, i) => <View key={i} style={[s.center, { width: `${100 / 7}%`, height: 30 }]}><T t="footStrong" c="slateDeep">{d}</T></View>)}
          {cells.map((d, i) => {
            if (!d) return <View key={i} style={{ width: `${100 / 7}%`, height: 44 }} />;
            const on = dayKey(d) === key;
            const was = dayKey(d) === dayKey(next);
            return (
              <Press key={i} disabled={!open(d)} accessibilityLabel={longDate(d)} accessibilityState={{ selected: on, disabled: !open(d) }} onPress={() => setKey(dayKey(d))} style={[s.center, { width: `${100 / 7}%`, height: 44 }]}>
                <View style={[s.center, { width: 40, height: 40, borderRadius: 20, backgroundColor: on ? c.main : 'transparent', borderWidth: was && !on ? 2 : 0, borderStyle: 'dashed', borderColor: c.main }]}><T t={on ? 'headline' : 'body'} color={on ? '#FFFFFF' : c.ink} allowFontScaling={false} style={{ opacity: open(d) ? 1 : 0.35 }}>{d.getDate()}</T></View>
              </Press>
            );
          })}
        </View>
      </Card>
      <Card i={2} style={{ gap: 3 }}>
        <Animated.View key={`${key}${mode}`} entering={FadeIn.duration(180)} style={{ gap: 3 }}>
          <T t="headline">{same ? 'Choose the new day' : !moved ? 'You are already paid on that day' : `Payday moves from ${shortDate(next)} to ${shortDate(lands)}`}</T>
          <T t="sub" c="slateDeep">{same ? 'The dashed circle marks the day it is now.' : !moved ? 'Choose another day of the month.' : job.id !== mainJob(settings).id ? `${peso(job.takeHome)} is added on that day.` : dayKey(lands) === dayKey(now) ? 'Your next cutoff starts today.' : after!.perDay === sum.perDay ? 'Your daily amount stays the same.' : `Your daily amount goes from ${peso(sum.perDay)} to ${peso(after!.perDay)}.`}{every && moved && !same && lands.getTime() !== fromKey(key).getTime() ? ' That date is a weekend, so it is paid the Friday before.' : ''}</T>
        </Animated.View>
      </Card>
    </Screen>
  );
}
