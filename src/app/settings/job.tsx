import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { confirm, toast } from '@/components/overlays';
import { OFTEN, payDaysText, SchedulePicker } from '@/components/payday-picker';
import { WalletSheet, WheelSheet } from '@/components/pickers';
import { Sheet } from '@/components/sheet';
import { Button, Card, cheer, Field, Press, Row, s, Screen, T, Toggle } from '@/components/ui';
import { mainJob, reschedule } from '@/domain/budget';
import { fromKey, fullDate } from '@/domain/dates';
import { showTyped, toNumber } from '@/domain/money';
import type { Job } from '@/domain/types';
import { newId, useStore } from '@/store';

export default function JobForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { settings, wallets } = useStore();
  const old = settings.jobs.find((j) => j.id === id);
  const isMain = !!old && mainJob(settings).id === old.id;
  const [job, setJob] = useState<Job>(() => old ?? { id: newId(), name: '', schedule: 'monthly', payDays: [30], fridayBefore: true, takeHome: 0, walletId: wallets.find((w) => !w.credit)?.id, since: new Date().toISOString() });
  const [main, setMain] = useState(isMain || !settings.jobs.length);
  const [sheet, setSheet] = useState<'start' | 'days' | 'wallet'>();
  const change = (patch: Partial<Job>) => setJob({ ...job, ...patch });
  const shut = () => setSheet(undefined);
  const save = () => {
    const st = useStore.getState();
    // Pay that is already due is added under the old schedule first.
    st.catchUp();
    const now = new Date();
    st.saveJob({ ...(old ? { ...reschedule(old, job, now), start: job.start, takeHome: job.takeHome, walletId: job.walletId } : { ...job, since: now.toISOString() }), name: job.name.trim(), main });
    cheer();
    router.back();
    toast(old ? 'Job saved' : `${job.name.trim()} is added`);
  };
  const leave = async () => {
    if (!old) return;
    if (settings.jobs.length === 1) {
      await confirm({ type: 'confirm', icon: 'briefcase', title: 'Add your new job first', message: 'Capsy plans your spending around at least one payday. Add the new job, then leave this one.', yes: 'OK', no: 'Close' });
      return;
    }
    if (!(await confirm({ icon: 'briefcase', title: `Leave ${old.name}?`, message: 'Its next paydays are removed. The pay you already got stays in your history.', yes: 'I left this job', no: 'Keep it' }))) return;
    const before = useStore.getState().settings;
    router.back();
    setTimeout(() => { useStore.getState().removeJob(old.id); toast(`${old.name} is removed`, () => useStore.getState().set({ jobs: before.jobs, carried: before.carried })); }, 350);
  };
  const wallet = wallets.find((w) => w.id === job.walletId);
  const card = { paddingHorizontal: 16 };
  return (
    <Screen title={old ? old.name : 'New job'} footer={<Button label={old ? 'Save job' : 'Add this job'} disabled={!job.name.trim() || !job.takeHome} onPress={save} />}>
      <Card i={0} pad={2} style={card}>
        <Field label="Company" placeholder="Name" autoCapitalize="words" maxLength={28} value={job.name} onChangeText={(name) => change({ name })} />
        <Row title="Started" right={job.start ? fullDate(fromKey(job.start)) : 'Choose a date'} last chevron onPress={() => setSheet('start')} />
      </Card>
      <Card i={1} pad={2} style={card}>
        <Row title="How often" right={OFTEN[job.schedule]} chevron onPress={() => setSheet('days')} />
        <Row title={job.schedule === 'twice' ? 'Paydays' : 'Payday'} right={payDaysText(job)} chevron onPress={() => setSheet('days')} />
        <Field label="Take-home pay" prefix="₱" placeholder="₱0" keyboardType="decimal-pad" maxLength={11} value={job.takeHome ? showTyped(String(job.takeHome)) : ''} onChangeText={(t) => change({ takeHome: toNumber(t) })} />
        <Row title="Goes to" right={wallet?.name ?? 'Choose a wallet'} chevron last={job.schedule === 'weekly'} onPress={() => setSheet('wallet')} />
        {job.schedule !== 'weekly' && <Row title="If payday is a weekend" right={job.fridayBefore ? 'Friday before' : 'Same day'} last onPress={() => change({ fridayBefore: !job.fridayBefore })} />}
      </Card>
      <Card i={2} pad={4} style={card}>
        <Row title="Main job" sub={isMain && settings.jobs.length > 1 ? 'To change it, turn this on in another job' : 'Your spending resets on its payday'} last>{isMain || !settings.jobs.length ? <T t="subStrong" c="deep">On</T> : <Toggle label="Main job" value={main} onChange={setMain} />}</Row>
      </Card>
      {old && <Press onPress={leave} style={[s.center, { height: 50 }]}><T t="headline" c="over">I left this job</T></Press>}
      <WheelSheet open={sheet === 'start'} onClose={shut} title="When did you start?" sub="Paydays before this date are not counted." value={job.start} onPick={(start) => change({ start })} />
      <WalletSheet open={sheet === 'wallet'} onClose={shut} value={job.walletId} onPick={(walletId) => change({ walletId })} title="Where does this pay go?" />
      <Sheet open={sheet === 'days'} onClose={shut} title="When does it pay you?" sub={old ? 'This cutoff stays as it is. The new days start with your next payday.' : undefined}>
        <View style={{ gap: 8 }}><SchedulePicker value={job} onChange={change} /></View>
        <Button label="Done" onPress={shut} />
      </Sheet>
    </Screen>
  );
}
