import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Constants from 'expo-constants';
import { buzz, confirm, toast } from '@/components/overlays';
import { Card, cheer, IconTile, Press, Screen, s, T, Toggle } from '@/components/ui';
import { Icon } from '@/components/icon';
import { clock, MONTHS, relativeDay, WEEKDAYS } from '@/domain/dates';
import { exportEntries, pickBackup, saveBackup } from '@/services/backup';
import { biometricName } from '@/services/lock';
import { stopTrips } from '@/services/trips';
import { useNow, useStore } from '@/store';
import { useColors } from '@/theme';

function Item({ icon, bg, title, value, last, onPress, toggle, onToggle }: { icon: string; bg: string; title: string; value?: string; last?: boolean; onPress?: () => void; toggle?: boolean; onToggle?: (v: boolean) => void }) {
  const c = useColors();
  const body = (
    <View style={s.row}>
      <IconTile name={icon} size={32} color="#FFFFFF" bg={bg} />
      <View style={[s.rowBody, { minHeight: 52 }, !last && { borderBottomWidth: 0.5, borderBottomColor: c.line }]}>
        <T style={{ flex: 1 }} numberOfLines={1}>{title}</T>
        {!!value && <T c="slateDeep" numberOfLines={1} style={{ maxWidth: 170 }}>{value}</T>}
        {onToggle ? <Toggle label={title} value={!!toggle} onChange={onToggle} /> : onPress && <Icon name="right" size={14} color={c.slate} />}
      </View>
    </View>
  );
  return onPress ? <Press scale={0.98} onPress={onPress}>{body}</Press> : body;
}

export default function Settings() {
  const c = useColors();
  const st = useStore((x) => x.settings);
  const used = useStore((x) => x.wallets.length + x.entries.length > 0);
  const now = useNow();
  const [bio, setBio] = useState<string | null>(null);
  useEffect(() => { biometricName().then(setBio); }, []);
  const started = st.startedAt ? new Date(st.startedAt) : now;
  const nth = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')}`;
  const pay = st.schedule === 'weekly' ? `Every ${WEEKDAYS[st.payDays[0]]}` : st.schedule === 'monthly' ? `Every ${nth(st.payDays[0])}` : st.payDays.join(' and ');
  const on = Object.values(st.reminders).filter(Boolean).length + (st.trips.on ? 1 : 0);
  const last = st.lastBackup ? new Date(st.lastBackup) : undefined;
  const { set } = useStore.getState();
  const failed = () => { buzz(); toast('That did not work. Try again.'); };
  const lock = async (v: boolean) => {
    if (v) return router.push('/passcode');
    if (await confirm({ icon: 'lock', title: 'Turn off the passcode?', message: 'Anyone holding this phone unlocked could open Capsy.', yes: 'Turn off', no: 'Keep it on' })) set({ lock: false });
  };
  const restore = async () => {
    try {
      const data = await pickBackup();
      if (!data) return;
      if (used && !(await confirm({ icon: 'cloud', title: 'Replace what is in Capsy now?', message: `The backup has ${data.wallets.length} wallets and ${data.entries.length} entries. Everything saved here now is removed.`, yes: 'Replace', no: 'Cancel' }))) return;
      await stopTrips().catch(() => {});
      useStore.getState().replace({ ...data, settings: { ...data.settings, lock: st.lock } });
      cheer();
      toast('Your backup is restored');
    } catch { buzz(); toast('This is not a Capsy backup file'); }
  };
  const sample = async () => {
    if (!(await confirm({ type: used ? 'delete' : 'confirm', icon: 'sparkles', title: 'Fill Capsy with sample data?', message: 'It replaces everything saved here now, so save a backup first if you need it.', yes: 'Use sample data', no: 'Cancel' }))) return;
    await stopTrips().catch(() => {});
    useStore.getState().useSample();
    router.dismissTo('/home');
    toast('This is sample data');
  };
  const erase = async () => {
    if (!(await confirm({ title: 'Erase everything?', message: 'Your wallets, entries, bills and goals are deleted from this phone. This cannot be undone.', yes: 'Erase everything', no: 'Cancel' }))) return;
    await stopTrips().catch(() => {});
    router.dismissAll();
    router.replace('/onboarding');
    setTimeout(() => useStore.getState().clear(), 300);
  };
  const box = { paddingHorizontal: 16 };
  return (
    <Screen title="Settings" gap={12}>
      <Card i={0} pad={0}>
        <Press scale={0.98} onPress={() => router.push('/settings/profile')} style={[s.row, { padding: 16, gap: 16 }]}>
          <View style={[s.center, { width: 60, height: 60, borderRadius: 30, backgroundColor: c.tint }]}><T t="title" c="deep">{(st.name[0] ?? '?').toUpperCase()}</T></View>
          <View style={{ flex: 1 }}><T t="title" numberOfLines={1}>{st.name}</T><T t="sub" c="slateDeep">Tracking since {MONTHS[started.getMonth()]}</T></View>
          <Icon name="right" size={14} color={c.slate} />
        </Press>
      </Card>
      <Card i={1} pad={2} style={box}>
        <Item icon="calendar" bg={c.main} title="Paydays" value={pay} onPress={() => router.push('/settings/paydays')} />
        <Item icon="tag" bg={c.main} title="Budgets" value={String(Object.keys(st.budgets).length || 'None')} onPress={() => router.push('/budgets')} />
        <Item icon="globe" bg={c.main} title="Currency" value="PHP" last />
      </Card>
      <Card i={2} pad={2} style={box}>
        <Item icon={bio ? 'face' : 'lock'} bg={c.slate} title={bio ? `Unlock with ${bio}` : 'Lock with a passcode'} toggle={st.lock} onToggle={lock} />
        <Item icon="eyeOff" bg={c.slate} title="Hide balances on open" toggle={st.hideBalances} onToggle={(hideBalances) => set({ hideBalances })} last />
      </Card>
      <Card i={3} pad={2} style={box}>
        <Item icon="cloud" bg={c.tile} title="Save a backup" value={last ? `${relativeDay(last, now)}, ${clock(last)}` : 'Not yet'} onPress={() => saveBackup().catch(failed)} />
        <Item icon="repeat" bg={c.tile} title="Restore a backup" onPress={restore} />
        <Item icon="doc" bg={c.tile} title="Export entries" onPress={() => exportEntries().catch(failed)} last />
      </Card>
      <Card i={4} pad={2} style={box}>
        <Item icon="sun" bg={c.main} title="Appearance" value={{ light: 'Light', dark: 'Dark', auto: 'Automatic' }[st.look]} onPress={() => router.push('/settings/appearance')} />
        <Item icon="heart" bg={c.main} title="Capsule name" value={st.capsule} onPress={() => router.push('/settings/capsule')} />
        <Item icon="bell" bg={c.main} title="Reminders" value={`${on} on`} onPress={() => router.push('/settings/reminders')} last />
      </Card>
      <Card i={5} pad={2} style={box}>
        <Item icon="sparkles" bg={c.slate} title="Try sample data" onPress={sample} />
        <Item icon="trash" bg={c.overFill} title="Erase everything" onPress={erase} last />
      </Card>
      <T t="foot" c="slateDeep" center>Capsy {Constants.expoConfig?.version}. A backup file is not encrypted, so keep it somewhere private. Goal photos are not in it.</T>
    </Screen>
  );
}
