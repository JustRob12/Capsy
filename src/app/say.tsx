import { ExpoSpeechRecognitionModule as Speech, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { TextInput, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { Icon } from '@/components/icon';
import { Kin } from '@/components/kin';
import { toast } from '@/components/overlays';
import { WalletSheet } from '@/components/pickers';
import { Sheet } from '@/components/sheet';
import { bump, Button, Card, cheer, Chip, enter, Field, Press, Row, s, Screen, T } from '@/components/ui';
import { categoryFor, expenseCategories } from '@/domain/catalog';
import { peso, showTyped, toNumber } from '@/domain/money';
import { matchWallet, parseSpoken, type Spoken } from '@/domain/parse';
import { withoutLocking } from '@/services/lock';
import { usualWallet } from '@/services/responses';
import { labelOf } from '@/domain/types';
import { useStore, useStreak } from '@/store';
import { SPRING } from '@/motion';
import { alpha, TYPE, useColors } from '@/theme';

const WAVE = [0.12, 0.24, 0.42, 0.3, 0.6, 0.9, 0.54, 0.72, 0.4, 1, 0.66, 0.45, 0.84, 0.36, 0.6, 0.26, 0.42, 0.2, 0.1];
function Bar({ i, tall, volume, on }: { i: number; tall: number; volume: SharedValue<number>; on: boolean }) {
  const c = useColors();
  const beat = useSharedValue(0);
  useEffect(() => { beat.set(on ? withRepeat(withTiming(1, { duration: 380 + ((i * 97) % 260) }), -1, true) : withTiming(0)); }, [on, i, beat]);
  const a = useAnimatedStyle(() => ({ height: 10 + tall * 84 * (0.12 + volume.value * (0.55 + beat.value * 0.45)) }));
  return <Animated.View style={[{ flex: 1, maxWidth: 10, borderRadius: 5, backgroundColor: i < 13 ? c.main : c.soft }, a]} />;
}

export default function Say() {
  const c = useColors();
  const streak = useStreak();
  const wallets = useStore((x) => x.wallets);
  const budgets = useStore((x) => x.settings.budgets);
  const [on, setOn] = useState(false);
  const [text, setText] = useState('');
  const [problem, setProblem] = useState('');
  const [edits, setEdits] = useState<Record<number, Partial<Spoken> & { walletId?: string; gone?: boolean }>>({});
  const [edit, setEdit] = useState<number>();
  const [pick, setPick] = useState(false);
  const volume = useSharedValue(0.25);
  const ring = useSharedValue(1);
  const usual = usualWallet();
  // A budget the person added, such as Gym, wins over the built-in guess when its name is said.
  const named = (e: Spoken) => Object.keys(budgets).map(categoryFor).find((x) => e.title.toLowerCase().includes(x.name.toLowerCase()))?.id;
  const found = parseSpoken(text).map((e, i) => ({ ...e, category: named(e) ?? e.category, walletId: matchWallet(wallets, e.walletHint) ?? usual, i, ...edits[i] })).filter((e) => !e.gone);
  const current = found.find((e) => e.i === edit);
  const change = (patch: object) => edit !== undefined && setEdits({ ...edits, [edit]: { ...edits[edit], ...patch } });

  useSpeechRecognitionEvent('start', () => setOn(true));
  useSpeechRecognitionEvent('end', () => { setOn(false); volume.set(withTiming(0.7)); });
  useSpeechRecognitionEvent('result', (e) => { const said = e.results[0]?.transcript; if (said) setText(said); });
  useSpeechRecognitionEvent('volumechange', (e) => { volume.set(withTiming(Math.max(0.1, Math.min(1, (e.value + 2) / 12)), { duration: 90 })); });
  useSpeechRecognitionEvent('error', (e) => { setOn(false); if (e.error !== 'aborted') setProblem(e.error === 'no-speech' ? 'Nothing was heard. Tap the microphone and try again.' : e.error === 'language-not-supported' ? 'This phone needs the English voice pack. Add it in the voice input settings.' : 'The microphone stopped. Try again, or type it below.'); });
  useEffect(() => { ring.set(on ? withRepeat(withSequence(withTiming(1.22, { duration: 650 }), withTiming(1, { duration: 650 })), -1) : withSpring(1, SPRING)); }, [on, ring]);
  const halo = useAnimatedStyle(() => ({ transform: [{ scale: ring.value }] }));

  const toggle = async () => {
    bump();
    setProblem('');
    if (on) return Speech.stop();
    try {
      const ok = await withoutLocking(() => Speech.requestPermissionsAsync());
      if (!ok.granted) return setProblem('Allow the microphone and speech recognition in your phone settings, or type it below.');
      setText('');
      setEdits({});
      let local = false;
      try { local = Speech.supportsOnDeviceRecognition(); } catch { /* Older phones cannot tell. */ }
      Speech.start({ lang: 'en-PH', interimResults: true, continuous: false, requiresOnDeviceRecognition: local, volumeChangeEventOptions: { enabled: true, intervalMillis: 90 }, contextualStrings: ['GCash', 'Maya', 'MariBank', 'jeep', 'tricycle', 'pesos', ...wallets.map((w) => w.name)] });
    } catch {
      setOn(false);
      setProblem('Voice is not available on this phone. You can type it below.');
    }
  };
  useEffect(() => () => { try { Speech.abort(); } catch { /* Nothing was running. */ } }, []);
  const save = () => {
    const ids = useStore.getState().addEntries(found.filter((e) => e.walletId).map((e) => ({ kind: 'expense', title: e.title, amount: e.amount, category: e.category, walletId: e.walletId! })));
    if (!ids.length) return;
    cheer();
    toast(ids.length === 1 ? 'Entry saved' : `${ids.length} entries saved`, () => useStore.getState().removeEntries(ids));
    if (router.canGoBack()) router.back();
    else router.replace('/home');
  };
  return (
    <Screen title="Say it" left="close" footer={<Button label={found.length ? `Save ${found.length} ${found.length === 1 ? 'entry' : 'entries'}` : 'Say an expense first'} disabled={!found.length || !usual} onPress={save} />}>
      <View style={{ minHeight: 78, paddingHorizontal: 4 }}><T t="title" c={text ? 'ink' : 'slateDeep'} style={{ fontSize: 25, lineHeight: 32 }}>{text ? `“${text}”` : on ? 'Listening' : 'Try “Paid 64 for the jeep and 185 for lunch”'}</T></View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6, height: 104 }}>{WAVE.map((tall, i) => <Bar key={i} i={i} tall={tall} volume={volume} on={on} />)}</View>
      {found.length > 0 && (
        <Animated.View entering={enter(0)} style={{ gap: 8 }}>
          <T t="title" style={{ paddingHorizontal: 4 }}>Found {found.length} {found.length === 1 ? 'entry' : 'entries'}</T>
          <Card pad={4} style={{ paddingHorizontal: 16 }}>{found.map((e, i) => <Animated.View key={e.i} entering={enter(i)}><Row icon={categoryFor(e.category).icon} title={e.title} sub={`${categoryFor(e.category).name}, from ${wallets.find((w) => w.id === e.walletId)?.name ?? 'no wallet'}`} right={peso(e.amount)} note="Today" last={i === found.length - 1} onPress={() => setEdit(e.i)} /></Animated.View>)}</Card>
          <T t="foot" c="slateDeep" style={{ paddingHorizontal: 4 }}>Tap an entry to change it before saving.</T>
        </Animated.View>
      )}
      {!!problem && <Animated.View entering={enter(0)}><T t="sub" c="over" center>{problem}</T></Animated.View>}
      <View style={{ alignItems: 'center', marginTop: 'auto' }}>
        <Kin size={112} pose="listen" count={streak.count} level={streak.level} />
        <Press silent scale={0.88} onPress={toggle} accessibilityLabel={on ? 'Stop listening' : 'Start listening'} style={[s.center, { width: 84, height: 84 }]}>
          <Animated.View style={[{ position: 'absolute', width: 80, height: 80, borderRadius: 40, backgroundColor: alpha(c.main, 0.16) }, halo]} />
          <View style={[s.center, { width: 64, height: 64, borderRadius: 32, backgroundColor: c.main }]}><Icon name={on ? 'check' : 'mic'} size={27} color="#FFFFFF" /></View>
        </Press>
      </View>
      {!on && <TextInput accessibilityLabel="Type it instead" value={text} onChangeText={(t) => { setText(t); setEdits({}); }} placeholder="Or type it here" placeholderTextColor={c.slateDeep} selectionColor={c.main} style={[TYPE.body, { backgroundColor: c.card, borderRadius: 24, height: 48, paddingHorizontal: 18, color: c.ink, lineHeight: undefined }]} />}
      {!usual && <Button label="Add a wallet first" kind="soft" onPress={() => router.replace('/wallet/choose')} />}
      <Sheet open={!!current && !pick} onClose={() => setEdit(undefined)} title="Change this entry">
        {current && (
          <>
            <View>
              <Field label="What" value={current.title} onChangeText={(title) => change({ title })} />
              <Field label="Amount" prefix="₱" keyboardType="decimal-pad" value={current.amount ? showTyped(String(current.amount)) : ''} onChangeText={(t) => change({ amount: toNumber(t) })} />
              <Row title="Paid from" right={labelOf(wallets, current.walletId)} chevron last onPress={() => setPick(true)} />
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{expenseCategories(budgets).map((x) => <Chip key={x.id} label={x.name} on={x.id === current.category} onPress={() => change({ category: x.id })} />)}</View>
            <View style={{ gap: 4 }}><Button label="Done" onPress={() => setEdit(undefined)} /><Button label="Remove it" kind="quiet" onPress={() => { change({ gone: true }); setEdit(undefined); }} /></View>
          </>
        )}
      </Sheet>
      <WalletSheet open={pick} onClose={() => setPick(false)} value={current?.walletId} onPick={(walletId) => change({ walletId })} title="Paid from" />
    </Screen>
  );
}
