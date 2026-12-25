import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Keyboard, StyleSheet, View } from 'react-native';
import Animated, { FadeOut, SlideOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { biometricName, checkPasscode, provePhoneOwner, scanFace, useLock, waitLeft } from '@/services/lock';
import { useStore, useStreak } from '@/store';
import { useColors } from '@/theme';
import { Kin } from './kin';
import { confirm, dismiss, toast } from './overlays';
import { Dots, PinPad } from './pin';
import { buzz, cheer, Press, T } from './ui';

export function LockScreen() {
  const on = useStore((s) => s.settings.lock && s.settings.onboarded);
  const locked = useLock((s) => s.locked);
  const [cover, setCover] = useState(false);
  const started = useRef(false);
  const c = useColors();
  useEffect(() => {
    // Only a passcode that was on when the app opened locks it straight away.
    if (!started.current && on) useLock.setState({ locked: true });
    started.current = true;
    if (!on) return;
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') setCover(false);
      if (useLock.getState().paused) return;
      setCover(s !== 'active');
      if (s === 'background') {
        Keyboard.dismiss();
        dismiss();
        useLock.setState({ locked: true });
      }
    });
    return () => sub.remove();
  }, [on]);
  if (on && locked) return <Unlock />;
  if (on && cover) return <Animated.View exiting={FadeOut.duration(180)} style={[StyleSheet.absoluteFill, { backgroundColor: c.main }]} />;
  return null;
}

function Unlock() {
  const c = useColors();
  const inset = useSafeAreaInsets();
  const streak = useStreak();
  const [code, setCode] = useState('');
  const [wrong, setWrong] = useState(0);
  const [wait, setWait] = useState(0);
  const [bio, setBio] = useState<string | null>(null);
  const open = () => { cheer(); useLock.setState({ locked: false }); };
  const face = useCallback(async () => { if (await scanFace()) open(); }, []);
  useEffect(() => {
    waitLeft().then(setWait);
    let name: string | null = null;
    // Face ID itself makes the app inactive for a moment, so only a real return from the background asks again.
    let away = AppState.currentState !== 'active';
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background') away = true;
      if (s !== 'active' || !away) return;
      away = false;
      if (name) face();
    });
    biometricName().then((n) => {
      name = n;
      setBio(n);
      if (n && !away) face();
    });
    return () => sub.remove();
  }, [face]);
  const waiting = wait > 0;
  useEffect(() => {
    if (!waiting) return;
    const id = setInterval(() => waitLeft().then(setWait), 1000);
    return () => clearInterval(id);
  }, [waiting]);
  const key = async (k: string) => {
    if (waiting) return buzz();
    if (k === 'del') return setCode(code.slice(0, -1));
    if (code.length >= 4) return;
    const next = code + k;
    setCode(next);
    if (next.length < 4) return;
    if (await checkPasscode(next)) return open();
    buzz();
    setWrong((n) => n + 1);
    setWait(await waitLeft());
    setTimeout(() => setCode(''), 320);
  };
  const forgot = async () => {
    const proved = await provePhoneOwner();
    if (proved) {
      useStore.getState().set({ lock: false });
      open();
      router.push('/passcode');
    } else if (proved === null) {
      const yes = await confirm({ title: 'Erase Capsy and start over?', message: 'This phone has no screen lock to confirm it is you, so the only way in is to delete everything saved in Capsy. A backup file can bring it back.', yes: 'Erase everything', no: 'Keep trying' });
      if (!yes) return;
      useStore.getState().clear();
      useLock.setState({ locked: false });
      router.replace('/onboarding');
      toast('Everything was erased');
    }
  };
  return (
    <Animated.View exiting={SlideOutUp.duration(420)} accessibilityViewIsModal style={[StyleSheet.absoluteFill, { backgroundColor: c.main, paddingTop: inset.top + 8, paddingBottom: inset.bottom + 18, alignItems: 'center', justifyContent: 'space-between' }]}>
      <StatusBar style="light" />
      <View style={{ alignItems: 'center', gap: 16 }}>
        <Kin size={118} onColor pose="hide" count={streak.count} level={streak.level} />
        <T t="headline" color="#FFFFFF" center>{waiting ? `Try again in ${wait} seconds` : 'Enter your passcode'}</T>
        <Dots count={code.length} wrong={wrong} />
      </View>
      <PinPad onKey={key} extra={bio ? { icon: 'face', label: `Use ${bio}` } : undefined} onExtra={face} />
      <Press onPress={forgot} hitSlop={12} style={{ padding: 10 }}><T t="subStrong" color="#FFFFFF">Forgot passcode?</T></Press>
    </Animated.View>
  );
}
