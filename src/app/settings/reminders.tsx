import { router } from 'expo-router';
import { Linking, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { confirm } from '@/components/overlays';
import { Card, enter, IconTile, Row, s, Screen, T, Toggle } from '@/components/ui';
import { clock, longDate } from '@/domain/dates';
import type { Settings } from '@/domain/types';
import { withoutLocking } from '@/services/lock';
import { allowNotifications, planReminders } from '@/services/reminders';
import { stopTrips } from '@/services/trips';
import { useNow, useStore } from '@/store';
import { useColors } from '@/theme';

export default function Reminders() {
  const c = useColors();
  const { settings: st, set } = useStore();
  const now = useNow();
  const change = async (key: keyof Settings['reminders'], v: boolean) => {
    set({ reminders: { ...st.reminders, [key]: v } });
    if (!v || (await withoutLocking(allowNotifications))) return;
    if (await confirm({ type: 'confirm', icon: 'bell', title: 'Notifications are off', message: 'Allow notifications for Capsy in your phone settings to get this reminder.', yes: 'Open settings', no: 'Not now' })) Linking.openSettings();
  };
  const trips = async (v: boolean) => {
    if (v) return router.push('/trips-intro');
    set({ trips: { ...st.trips, on: false } });
    await stopTrips().catch(() => {});
  };
  const next = planReminders(now)[0];
  const list = [
    { key: 'bills', icon: 'bolt', title: 'Bills due soon', sub: 'Two days before each bill' },
    { key: 'daily', icon: 'sun', title: 'Daily amount', sub: 'Every morning at 8:00' },
    { key: 'log', icon: 'pencil', title: 'Log your day', sub: 'Evenings, if nothing is logged' },
  ] as const;
  return (
    <Screen title="Reminders">
      <Animated.View entering={enter(0)} style={{ gap: 4, paddingHorizontal: 4 }}><T t="large">Only the useful ones</T><T c="slateDeep">Pick what is worth a buzz.</T></Animated.View>
      <Card i={1} pad={4} style={{ paddingHorizontal: 16 }}>
        {list.map((r) => <Row key={r.key} icon={r.icon} title={r.title} sub={r.sub}><Toggle label={r.title} value={st.reminders[r.key]} onChange={(v) => change(r.key, v)} /></Row>)}
        <Row icon="car" title="Trip fares" sub={st.trips.on ? 'On. Tap to change' : 'When you arrive somewhere far'} onPress={() => router.push(st.trips.on ? '/settings/trips' : '/trips-intro')}><Toggle label="Trip fares" value={st.trips.on} onChange={trips} /></Row>
        <Row icon="briefcase" title="Payday recap" sub="On each payday, at 9:00" last><Toggle label="Payday recap" value={st.reminders.recap} onChange={(v) => change('recap', v)} /></Row>
      </Card>
      {next && (
        <Card i={2} style={{ gap: 12 }}>
          <T t="subStrong" c="slateDeep">{`Coming ${longDate(next.date)}`}</T>
          <View style={[s.row, { backgroundColor: c.page, borderRadius: 20, padding: 12 }]}><IconTile name="chart" size={40} color="#FFFFFF" bg={c.main} /><View style={{ flex: 1 }}><View style={s.between}><T t="subStrong" style={{ flex: 1 }} numberOfLines={1}>{next.title}</T><T t="foot" c="slateDeep">{clock(next.date)}</T></View><T t="sub" c="slateDeep">{next.body}</T></View></View>
        </Card>
      )}
    </Screen>
  );
}
