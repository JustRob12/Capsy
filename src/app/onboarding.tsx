import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState, type ReactNode } from 'react';
import { BackHandler, Keyboard, KeyboardAvoidingView, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeOut, SlideInLeft, SlideInRight, SlideOutLeft, SlideOutRight, useAnimatedStyle, useSharedValue, withDelay, withSpring, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '@/components/icon';
import { Kin } from '@/components/kin';
import { NameCapsule } from '@/components/name-capsule';
import { buzz, confirm, toast } from '@/components/overlays';
import { MainBadge, PaydayPicker, scheduleText } from '@/components/payday-picker';
import { WheelSheet } from '@/components/pickers';
import { Button, Card, cheer, enter, layout, Press, ProviderTile, Rolling, Round, Row, s, T } from '@/components/ui';
import { jobKey, mainJob, partOfPay, periodFor, totalNote, totals } from '@/domain/budget';
import { fromKey, fullDate } from '@/domain/dates';
import { peso } from '@/domain/money';
import type { Job, PaySchedule } from '@/domain/types';
import { pickBackup } from '@/services/backup';
import { newId, useStore, useStreak, useSummary } from '@/store';
import { calm, SOFT } from '@/motion';
import { alpha, TYPE, useColors } from '@/theme';

const STEPS = ['intro', 'name', 'hello', 'capsule', 'job', 'work', 'payday', 'jobs', 'wallets', 'done'] as const;
type Step = (typeof STEPS)[number];

const newJob = (schedule: PaySchedule): Job => ({ id: newId(), name: '', schedule, payDays: schedule === 'twice' ? [15, 30] : [30], fridayBefore: true, takeHome: 0, since: new Date().toISOString() });

function Column({ i, fill, icon, height }: { i: number; fill: number; icon: IconName; height: number }) {
  const c = useColors();
  const h = useSharedValue(0);
  useEffect(() => { h.set(withDelay(200 + i * 110, withSpring(fill, SOFT))); }, [h, i, fill]);
  const a = useAnimatedStyle(() => ({ height: h.value * height }));
  return (
    <View style={{ flex: 1, height, borderRadius: 32, backgroundColor: alpha('#FFFFFF', 0.24), justifyContent: 'flex-end', overflow: 'hidden' }}>
      <Animated.View style={[{ borderRadius: 32, backgroundColor: '#FFFFFF', alignItems: 'center', paddingTop: 18, overflow: 'hidden' }, a]}><Icon name={icon} size={28} color={c.main} /></Animated.View>
    </View>
  );
}

export default function Onboarding() {
  const c = useColors();
  const inset = useSafeAreaInsets();
  const streak = useStreak();
  const { height } = useWindowDimensions();
  const [at, setAt] = useState(0);
  const [forward, setForward] = useState(true);
  const settings = useStore((x) => x.settings);
  const wallets = useStore((x) => x.wallets);
  const [name, setName] = useState(settings.name);
  const [capsule, setCapsule] = useState(settings.capsule);
  // The job being typed. It joins the saved list once its paydays are set.
  const [job, setJob] = useState<Job>(() => settings.jobs[0] ?? newJob('twice'));
  // Not answered yet when undefined.
  const [working, setWorking] = useState<boolean | undefined>(settings.jobs.length ? true : undefined);
  const [pickStart, setPickStart] = useState(false);
  const { jobs } = settings;
  const sum = useSummary();
  const money = totals(wallets, []);
  const step: Step = STEPS[at];
  const go = (n: number) => { setForward(n > at); setAt(n); };
  const back = () => go(step === 'wallets' && !working ? STEPS.indexOf('job') : at - 1);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { if (at === 0) return false; back(); return true; });
    return () => sub.remove();
  });
  const save = useStore.getState().set;

  const next = () => {
    if (step === 'name') save({ name: name.trim() });
    if (step === 'capsule') save({ capsule: capsule.trim() });
    if (step === 'job' && !working) { save({ jobs: [] }); return go(STEPS.indexOf('wallets')); }
    if (step === 'payday') useStore.getState().saveJob({ ...job, name: job.name.trim() });
    if (step === 'wallets') {
      const st = useStore.getState();
      const main = st.wallets.find((w) => w.type === 'Bank' && !w.credit) ?? st.wallets.find((w) => !w.credit);
      // The balances just typed in already include this cutoff's pay.
      const today = new Date();
      const since = today.toISOString();
      const list = st.settings.jobs.map((j) => ({ ...j, since, walletId: j.walletId ?? main?.id }));
      // Part of this cutoff is already over, so only the rest of its pay is planned.
      const part = list.length ? partOfPay(mainJob({ jobs: list }), today) : undefined;
      save({ jobs: list, startedAt: since, paydaysDone: list.map((j) => jobKey(j, periodFor(today, j).key)), carried: part ? { [part.key]: part.amount } : {} });
      cheer();
    }
    if (step === 'done') { save({ onboarded: true }); router.replace('/home'); return; }
    go(at + 1);
  };
  const restore = async () => {
    try {
      const data = await pickBackup();
      if (!data) return;
      useStore.getState().replace(data);
      cheer();
      toast('Your backup is restored');
      router.replace('/home');
    } catch {
      buzz();
      await confirm({ type: 'confirm', icon: 'doc', title: 'This file cannot be restored', message: 'Choose the capsy-backup file you saved from Settings.', yes: 'OK', no: 'Close' });
    }
  };
  const blocked = (step === 'name' && !name.trim()) || (step === 'capsule' && !capsule.trim()) || (step === 'job' && working === undefined) || (step === 'work' && !job.name.trim()) || (step === 'payday' && !job.takeHome) || (step === 'jobs' && !jobs.length) || (step === 'wallets' && !wallets.length);
  const label = { intro: 'Get started', name: 'Continue', hello: 'Start setup', capsule: `Meet ${capsule.trim() || 'your capsule'}`, job: 'Continue', work: 'Continue', payday: 'Continue', jobs: 'Continue', wallets: 'Finish setup', done: 'Go to Home' }[step];
  const colored = step === 'intro' || step === 'hello' || step === 'done';
  const count = { capsule: 1, job: 2, work: 2, payday: 2, jobs: 2, wallets: 3 }[step as string];
  const open = (href: string) => router.push(href as never);
  const has = (t: string) => wallets.some((w) => (t === 'credit' ? w.credit : t === 'Cash' ? w.type === 'Personal' : w.type === t && !w.credit));

  const head = (title: string, text: string) => <View style={{ gap: 6, paddingHorizontal: 4 }}><T t="large" accessibilityRole="header">{title}</T><T c="slateDeep">{text}</T></View>;
  let body: ReactNode;
  if (step === 'intro') {
    const tall = Math.min(380, height * 0.43);
    body = (
      <View style={{ flex: 1, justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {([['food', 0.4], ['home', 0.61], ['bus', 0.29], ['target', 0.79], ['gift', 0.5]] as const).map(([icon, fill], i) => <Column key={icon} i={i} icon={icon} fill={fill} height={tall} />)}
          <Animated.View entering={calm(ZoomIn.delay(900))} style={{ position: 'absolute', left: 0, right: 0, bottom: tall * 0.27, alignItems: 'center' }}><Kin size={tall * 0.33} onColor count={7} level={0.45} /></Animated.View>
        </View>
        <View style={{ gap: 10, paddingVertical: 18 }}>
          <Animated.View entering={enter(5)}><T t="large" color="#FFFFFF">Make it to payday with money left</T></Animated.View>
          <Animated.View entering={enter(7)}><T color="#FFFFFF">Capsy sets aside your bills, then shows what is safe to spend each day.</T></Animated.View>
        </View>
      </View>
    );
  } else if (step === 'name') {
    body = (
      <>
        {head("What's your name?", 'A first name or nickname is fine.')}
        <View style={{ borderWidth: 2, borderColor: c.main, borderRadius: 24, backgroundColor: c.card, height: 72, justifyContent: 'center', paddingHorizontal: 20 }}>
          <TextInput autoFocus accessibilityLabel="Your name" value={name} onChangeText={setName} maxLength={24} autoCapitalize="words" autoComplete="given-name" textContentType="givenName" returnKeyType="next" onSubmitEditing={() => name.trim() && next()} placeholder="Name" placeholderTextColor={c.slate} selectionColor={c.main} style={[TYPE.title, { color: c.ink, height: 60, lineHeight: undefined, paddingVertical: 0, fontSize: 24 }]} />
        </View>
        <T t="foot" c="slateDeep" style={{ paddingHorizontal: 4 }}>Your name stays on this phone.</T>
      </>
    );
  } else if (step === 'hello') {
    body = (
      <>
        <View style={{ gap: 6 }}><T t="large" color="#FFFFFF" center>Hi {name.trim()}, welcome</T><T color="#FFFFFF" center>Good to have you at Capsy.</T></View>
        <View style={s.center}><Kin size={230} onColor /></View>
        <Card style={{ gap: 2, paddingTop: 18, boxShadow: '0 6px 24px rgba(26,28,30,0.08)' }}>
          <T t="title">Three things to set up</T>
          <Row icon="heart" title="Name your capsule" sub="It keeps you company every day" />
          <Row icon="calendar" title="Add your job, if you have one" sub="And when it pays you" />
          <Row icon="card" title="Add your wallets" sub="Bank, e-bank or personal" last />
        </Card>
      </>
    );
  } else if (step === 'capsule') body = <>{head('Name your capsule', 'Think of it as a pet. It starts empty and fills a little each day you use Capsy.')}<NameCapsule value={capsule} onChange={setCapsule} /></>;
  else if (step === 'job') {
    const options = [
      { yes: true, icon: 'briefcase', title: 'Yes, I get paid', sub: 'See what is safe to spend until payday' },
      { yes: false, icon: 'card', title: 'Not right now', sub: 'See the total money in your wallets' },
    ] as const;
    body = (
      <>
        {head('Do you have a job?', 'You can change this any time in Settings.')}
        {options.map((o, i) => (
          <Card key={o.title} i={i} pad={2} style={{ paddingHorizontal: 14, borderWidth: 2, borderColor: working === o.yes ? c.main : c.card }}>
            <Row icon={o.icon} title={o.title} sub={o.sub} last onPress={() => setWorking(o.yes)}>{working === o.yes && <Icon name="checkCircle" size={22} color={c.main} />}</Row>
          </Card>
        ))}
        <T t="foot" c="slateDeep" style={{ paddingHorizontal: 4 }}>Bills, goals and wallets work the same either way.</T>
      </>
    );
  } else if (step === 'work') {
    body = (
      <>
        {head('Where do you work?', 'A company, a client or your own business.')}
        <View style={{ borderWidth: 2, borderColor: c.main, borderRadius: 24, backgroundColor: c.card, height: 72, justifyContent: 'center', paddingHorizontal: 20 }}>
          <TextInput autoFocus accessibilityLabel="Where you work" value={job.name} onChangeText={(v) => setJob({ ...job, name: v })} maxLength={28} autoCapitalize="words" returnKeyType="done" placeholder="Company" placeholderTextColor={c.slate} selectionColor={c.main} style={[TYPE.title, { color: c.ink, height: 60, lineHeight: undefined, paddingVertical: 0, fontSize: 24 }]} />
        </View>
        <Card pad={2} style={{ paddingHorizontal: 18 }}><Row title="When did you start?" right={job.start ? fullDate(fromKey(job.start)) : 'Choose'} rightColor={c.deep} last onPress={() => { Keyboard.dismiss(); setPickStart(true); }} /></Card>
        <T t="foot" c="slateDeep" style={{ paddingHorizontal: 4 }}>This stays on your phone.</T>
      </>
    );
  } else if (step === 'payday') body = <>{head(`When does ${job.name.trim()} pay you?`, !jobs.length || mainJob(settings).id === job.id ? 'Your spending resets on these days.' : 'This pay is added on the day it arrives.')}<PaydayPicker value={job} onChange={(p) => setJob({ ...job, ...p })} /></>;
  else if (step === 'jobs') {
    const edit = (j: Job) => { setJob(j); go(STEPS.indexOf('work')); };
    body = (
      <>
        {head('Any other jobs?', 'Add each one, even if it pays on different days.')}
        {jobs.map((j, i) => <Card key={j.id} i={i} pad={4} style={{ paddingHorizontal: 16 }}><Row icon="briefcase" title={j.name} sub={`${scheduleText(j)}, ${peso(j.takeHome)}${j.schedule === 'twice' ? ' each' : ''}`} last onPress={() => edit(j)}>{mainJob(settings).id === j.id && <MainBadge />}</Row></Card>)}
        <Press scale={0.98} onPress={() => edit(newJob('monthly'))} style={[s.row, { height: 58, borderRadius: 22, borderWidth: 1.5, borderStyle: 'dashed', borderColor: c.slate, paddingHorizontal: 18 }]}><Icon name="plus" size={20} color={c.main} /><T t="headline" c="deep" style={{ flex: 1 }}>Add another job</T><T t="sub" c="slateDeep">Optional</T></Press>
        <T t="foot" c="slateDeep" style={{ paddingHorizontal: 4 }}>Your spending resets on your main job's payday. Pay from other jobs is added the day it arrives. Tap a job to change it.</T>
      </>
    );
  }
  else if (step === 'wallets') {
    const tiles = [
      { key: 'Bank', label: 'Bank', icon: 'bank', go: '/wallet/choose?type=Bank' },
      { key: 'E-bank', label: 'E-bank', icon: 'phone', go: '/wallet/choose?type=E-bank' },
      { key: 'Cash', label: 'Cash', icon: 'peso', go: '/wallet/new?provider=Cash' },
      { key: 'credit', label: 'Credit card', icon: 'card', go: '/wallet/choose?credit=1' },
    ] as const;
    body = (
      <>
        {head('Where is your money?', 'Pick the ones you use. Balances stay on this phone.')}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {tiles.map((t) => {
            const on = has(t.key);
            return (
              <Press key={t.key} onPress={() => open(t.go)} style={{ width: '48%', flexGrow: 1, height: 108, borderRadius: 24, padding: 16, justifyContent: 'space-between', borderWidth: 2, borderColor: on ? c.main : c.card, backgroundColor: on ? c.tint : c.card }}>
                <View style={s.between}><Icon name={t.icon} size={26} color={c.main} />{on ? <Animated.View entering={calm(ZoomIn)}><Icon name="checkCircle" size={22} color={c.main} /></Animated.View> : <Icon name="plus" size={20} color={c.slateDeep} />}</View>
                <T t="headline">{t.label}</T>
              </Press>
            );
          })}
        </View>
        {wallets.length > 0 && (
          <Card pad={4} style={{ paddingHorizontal: 16 }}>
            {wallets.map((w, i) => <Animated.View key={w.id} entering={enter(i)} layout={layout}><Row tile={<ProviderTile provider={w.provider} logo={w.logo} />} title={w.name} sub={`${w.provider}, ${w.credit ? 'credit card' : w.type.toLowerCase()}`} right={peso(w.opening)} last={i === wallets.length - 1} onPress={() => open(`/wallet/new?id=${w.id}`)} /></Animated.View>)}
          </Card>
        )}
      </>
    );
  } else
    body = (
      <>
        <View style={{ gap: 6 }}><T t="large" color="#FFFFFF" center>You and {capsule} are ready</T><T color="#FFFFFF" center>{sum.hasJob ? `Your first cutoff ends in ${sum.daysLeft} ${sum.daysLeft === 1 ? 'day' : 'days'}.` : 'All your money is in one place now.'}</T></View>
        <View style={s.center}><Kin size={250} onColor pose="happy" count={streak.count} level={streak.level} /></View>
        <Card style={{ alignItems: 'center', gap: 4, paddingVertical: 20, boxShadow: '0 6px 24px rgba(26,28,30,0.08)' }}>
          <T t="subStrong" c="slateDeep">{sum.hasJob ? 'Safe to spend until payday' : 'Total in your wallets'}</T>
          <Rolling value={peso(sum.hasJob ? sum.left : money.net)} fit={290} />
          <T t="sub" c="slateDeep">{sum.hasJob ? `${peso(sum.perDay)} a day for ${sum.daysLeft} ${sum.daysLeft === 1 ? 'day' : 'days'}` : totalNote(money, wallets.length, peso)}</T>
        </Card>
        <T c="slateDeep" center style={{ paddingHorizontal: 20 }}>Log something each day to fill up {capsule}. Add your bills next, and Capsy {sum.hasJob ? 'sets that money aside' : 'reminds you before they are due'}.</T>
      </>
    );

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: step === 'intro' ? c.main : colored ? c.home : c.page }}>
      <StatusBar style={colored || c.dark ? 'light' : 'dark'} animated />
      {(step === 'hello' || step === 'done') && <Animated.View entering={FadeIn.duration(350)} exiting={FadeOut.duration(250)} style={StyleSheet.absoluteFill}><LinearGradient colors={[c.main, c.main, c.middle, c.home]} locations={[0, 0.25, 0.41, 0.6]} start={{ x: 0.55, y: 0 }} end={{ x: 0.45, y: 1 }} style={{ flex: 1 }} /></Animated.View>}
      <View style={{ paddingTop: inset.top + 4, height: inset.top + (colored ? 14 : 56), paddingHorizontal: 16 }}>
        {!colored && <Animated.View entering={FadeIn} style={[s.between]}><Round icon="left" label="Back" onPress={back} /><T t="headline">{count ? `Step ${count} of 3` : ''}</T><View style={{ width: 44 }} /></Animated.View>}
      </View>
      <Animated.View key={step} style={{ flex: 1 }} entering={at === 0 && forward ? undefined : calm(forward ? SlideInRight : SlideInLeft)} exiting={(forward ? SlideOutLeft : SlideOutRight).duration(260)}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, padding: 16, paddingTop: 14, gap: 16 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>{body}</ScrollView>
      </Animated.View>
      <View style={{ paddingHorizontal: 16, paddingBottom: inset.bottom + 14, paddingTop: 8, gap: 4 }}>
        <Button label={label} kind={step === 'intro' ? 'white' : 'main'} disabled={blocked} onPress={next} />
        {step === 'intro' && <Press onPress={restore} style={[s.center, { height: 48 }]}><T t="headline" color="#FFFFFF">Restore a backup</T></Press>}
      </View>
      <WheelSheet open={pickStart} onClose={() => setPickStart(false)} title="When did you start?" sub="Paydays before this date are not counted." value={job.start} onPick={(start) => setJob({ ...job, start })} />
    </KeyboardAvoidingView>
  );
}
