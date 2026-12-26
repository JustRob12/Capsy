import { useEffect, useState } from 'react';
import { AppState, Linking } from 'react-native';
import { router } from 'expo-router';
import { confirm, toast } from '@/components/overlays';
import { InputSheet } from '@/components/pickers';
import { Card, Press, Row, s, Screen, Segmented, T, Toggle } from '@/components/ui';
import { peso, toNumber } from '@/domain/money';
import { routeKey } from '@/domain/trips';
import { forgetPlaces, resumeTrips, stopTrips, tripAccess, type Access } from '@/services/trips';
import { useStore } from '@/store';

const nice = (key: string) => key.split(' | ').map((p) => p.replace(/(^|\s)\S/g, (x) => x.toUpperCase())).join(' and ');

export default function Trips() {
  const { settings, entries, set } = useStore();
  const t = settings.trips;
  const [access, setAccess] = useState<Access>('always');
  const [fare, setFare] = useState<string>();
  const [adding, setAdding] = useState<{ from?: string }>();
  useEffect(() => {
    const check = () => tripAccess().then((a) => { setAccess(a); if (a === 'always') resumeTrips().catch(() => {}); });
    check();
    const sub = AppState.addEventListener('change', (x) => { if (x === 'active') check(); });
    return () => sub.remove();
  }, []);
  const change = (patch: Partial<typeof t>) => set({ trips: { ...t, ...patch } });
  const toggle = (on: boolean) => { if (on) return router.push('/trips-intro'); change({ on: false }); stopTrips().catch(() => {}); };
  const usual = Object.entries(t.usual);
  const wipe = async () => {
    if (!(await confirm({ title: 'Delete trip history?', message: 'The places, times and usual fares are removed. The fares you saved stay in your history.', yes: 'Delete trips', no: 'Keep them' }))) return;
    useStore.setState({ entries: entries.map((e) => (e.trip ? { ...e, trip: undefined, title: 'Transport fare' } : e)) });
    change({ usual: {}, muted: [] });
    forgetPlaces();
    toast('Trip history deleted');
  };
  const label = (x: string) => <T t="subStrong" c="slateDeep" style={{ paddingHorizontal: 4, marginBottom: -8 }}>{x}</T>;
  const box = { paddingHorizontal: 16 };
  return (
    <Screen title="Trip fares">
      <Card i={0} pad={4} style={box}>
        <Row icon="car" title="Ask about fares" sub="When I arrive somewhere"><Toggle label="Ask about fares" value={t.on} onChange={toggle} /></Row>
        <Row title="Location access" note={{ always: 'Always', using: 'Only while open', off: 'Off' }[access]} sub={access !== 'always' && t.on ? 'Trip fares needs Always' : undefined} chevron last onPress={() => Linking.openSettings()} />
      </Card>
      {label('Ask when I travel more than')}
      <Segmented items={['2', '5', '10', '20'].map((v) => ({ value: v, label: `${v} km` }))} value={String(t.km)} onChange={(v) => change({ km: Number(v) })} />
      {label('Usual fares')}
      <Card i={1} pad={4} style={box}>{usual.length ? usual.map(([k, n], i) => <Row key={k} icon="bus" title={nice(k)} sub="Used for “Same as last time”" right={peso(n)} chevron last={i === usual.length - 1} onPress={() => setFare(k)} />) : <Row icon="bus" title="None yet" sub="Saved after your first trip" last />}</Card>
      {label('Never ask about')}
      <Card i={2} pad={4} style={box}>
        {t.muted.map((k) => <Row key={k} icon="home" title={nice(k)} sub="Both ways. Tap to ask again" onPress={() => change({ muted: t.muted.filter((m) => m !== k) })} />)}
        <Row icon="plus" title="Add a route" last onPress={() => setAdding({})} />
      </Card>
      <Press scale={0.98} onPress={wipe}><Card style={s.center}><T c="over">Delete trip history</T></Card></Press>
      <T t="foot" c="slateDeep" center>Trips are saved only on this phone. Your phone's map service looks up the place names, and places and times can be slightly off.</T>
      <InputSheet open={!!fare} onClose={() => setFare(undefined)} money title={fare ? nice(fare) : ''} sub="The usual fare for this route" value={fare ? String(t.usual[fare] ?? '') : ''} onSave={(v) => { if (!fare) return; const next = { ...t.usual }; if (toNumber(v)) next[fare] = toNumber(v); else delete next[fare]; change({ usual: next }); }} action="Save fare" />
      <InputSheet
        key={adding?.from ?? 'start'}
        open={!!adding}
        onClose={() => setAdding(undefined)}
        title={adding?.from ? `From ${adding.from} to where?` : 'Where does the route start?'}
        sub="Use the city name, like the ones in the question"
        value=""
        placeholder={adding?.from ? 'ex. Quezon City' : 'ex. Makati'}
        action={adding?.from ? 'Never ask about it' : 'Next'}
        onSave={(v) => {
          if (v && !adding?.from) {
            setAdding({ from: v });
            return true;
          }
          if (v && adding?.from) change({ muted: [...new Set([...t.muted, routeKey(adding.from, v)])] });
        }}
      />
    </Screen>
  );
}
