import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Kin } from '@/components/kin';
import { buzz, toast } from '@/components/overlays';
import { Dots, PinPad } from '@/components/pin';
import { cheer, Round, T, LightStatus } from '@/components/ui';
import { setPasscode } from '@/services/lock';
import { useStore, useStreak } from '@/store';
import { alpha, useColors } from '@/theme';

export default function Passcode() {
  const c = useColors();
  const streak = useStreak();
  const inset = useSafeAreaInsets();
  const [first, setFirst] = useState('');
  const [code, setCode] = useState('');
  const [wrong, setWrong] = useState(0);
  const key = async (k: string) => {
    if (k === 'del') return setCode(code.slice(0, -1));
    if (code.length >= 4) return;
    const next = code + k;
    setCode(next);
    if (next.length < 4) return;
    if (!first) return void setTimeout(() => { setFirst(next); setCode(''); }, 220);
    if (next === first) {
      await setPasscode(next);
      useStore.getState().set({ lock: true });
      cheer();
      router.back();
      toast('Capsy is locked with your passcode');
      return;
    }
    buzz();
    setWrong((n) => n + 1);
    setTimeout(() => { setCode(''); setFirst(''); }, 380);
  };
  const title = first ? 'Type it once more' : wrong ? 'They did not match. Start again' : 'Choose a passcode';
  return (
    <View style={{ flex: 1, backgroundColor: c.main, paddingTop: inset.top + 4, paddingBottom: inset.bottom + 30, justifyContent: 'space-between' }}>
      <LightStatus />
      <View style={{ paddingHorizontal: 16 }}><Round icon="close" label="Close" color="#FFFFFF" bg={alpha('#FFFFFF', 0.24)} onPress={() => router.back()} /></View>
      <View style={{ alignItems: 'center', gap: 18, marginTop: -50 }}>
        <Kin size={130} onColor pose="hide" count={streak.count} level={streak.level} />
        <Animated.View key={title} entering={FadeIn} exiting={FadeOut.duration(100)}><T t="headline" color="#FFFFFF" center>{title}</T></Animated.View>
        <Dots count={code.length} wrong={wrong} />
      </View>
      <PinPad onKey={key} />
    </View>
  );
}
