import { useEffect, useRef, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, SlideInDown, SlideOutDown, ZoomIn, ZoomOut, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';
import { useColors } from '@/theme';
import { Icon, type IconName } from './icon';
import { bump, buzz, cheer, Press, s, T } from './ui';

type Ask = { type?: 'delete' | 'confirm' | 'success'; icon?: IconName; title: string; message: string; yes: string; no: string };
type Note = { id: number; text: string; undo?: () => void };
const useOverlay = create<{ ask?: Ask & { done: (v: boolean) => void }; note?: Note }>()(() => ({}));

/** Opens the confirmation modal and waits for the answer. */
export const confirm = (ask: Ask) =>
  new Promise<boolean>((done) => {
    useOverlay.getState().ask?.done(false);
    if (ask.type === 'delete' || !ask.type) bump();
    else if (ask.type === 'success') cheer();
    useOverlay.setState({ ask: { ...ask, done } });
  });
export const dismiss = () => {
  useOverlay.getState().ask?.done(false);
  useOverlay.setState({ ask: undefined, note: undefined });
};
let count = 0;
export const toast = (text: string, undo?: () => void) => useOverlay.setState({ note: { id: ++count, text, undo } });
export { buzz };

function Modal() {
  const c = useColors();
  const ask = useOverlay((x) => x.ask);
  const answer = (v: boolean) => {
    const now = useOverlay.getState().ask;
    useOverlay.setState({ ask: undefined });
    now?.done(v);
  };
  useEffect(() => {
    if (!ask) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => (answer(false), true));
    return () => sub.remove();
  }, [ask]);
  const pop = useSharedValue(0);
  useEffect(() => {
    pop.set(0);
    if (ask) pop.set(withDelay(140, withSpring(1, { damping: 9, stiffness: 170 })));
  }, [ask, pop]);
  const icon = useAnimatedStyle(() => ({ transform: [{ scale: 0.4 + pop.value * 0.6 }, { rotate: `${(1 - pop.value) * -25}deg` }] }));
  if (!ask) return null;
  const danger = (ask.type ?? 'delete') === 'delete';
  return (
    <Animated.View key="modal" entering={FadeIn.duration(180)} exiting={FadeOut.duration(160)} style={[StyleSheet.absoluteFill, s.center, { backgroundColor: c.dark ? 'rgba(0,0,0,0.6)' : 'rgba(0,0,0,0.45)', padding: 32 }]}>
      <Pressable accessibilityLabel="Close" style={StyleSheet.absoluteFill} onPress={() => answer(false)} />
      <Animated.View accessibilityViewIsModal entering={ZoomIn.springify().damping(17).stiffness(210).withInitialValues({ transform: [{ scale: 0.86 }] })} exiting={ZoomOut.duration(140)} style={{ width: '100%', maxWidth: 340, backgroundColor: c.card, borderRadius: 34, padding: 16, paddingTop: 28, gap: 22, alignItems: 'center', boxShadow: '0 16px 40px rgba(0,0,0,0.22)' }}>
        <Animated.View style={[s.center, { width: 64, height: 64, borderRadius: 32, backgroundColor: danger ? c.overTint : c.tint }, icon]}>
          <Icon name={ask.icon ?? (danger ? 'trash' : 'check')} size={28} color={danger ? c.over : c.main} />
        </Animated.View>
        <View style={{ gap: 8 }}>
          <T t="title" center>{ask.title}</T>
          <T t="sub" c="slateDeep" center>{ask.message}</T>
        </View>
        <View style={{ gap: 8, alignSelf: 'stretch' }}>
          <Press onPress={() => answer(true)} style={[s.button, { height: 52, backgroundColor: danger ? c.overFill : c.main }]}><T t="headline" color="#FFFFFF">{ask.yes}</T></Press>
          <Press onPress={() => answer(false)} style={[s.button, { height: 52, backgroundColor: c.page }]}><T t="headline">{ask.no}</T></Press>
        </View>
      </Animated.View>
    </Animated.View>
  );
}

function Toast() {
  const c = useColors();
  const inset = useSafeAreaInsets();
  const note = useOverlay((x) => x.note);
  useEffect(() => {
    if (!note) return;
    const id = setTimeout(() => useOverlay.setState((x) => (x.note?.id === note.id ? { note: undefined } : x)), note.undo ? 5000 : 2800);
    return () => clearTimeout(id);
  }, [note]);
  if (!note) return null;
  return (
    <Animated.View key={note.id} entering={SlideInDown.springify().damping(18).stiffness(170)} exiting={SlideOutDown.duration(220)} accessibilityLiveRegion="polite" style={{ position: 'absolute', left: 16, right: 16, bottom: inset.bottom + 96, borderRadius: 24, backgroundColor: c.dark ? '#3E4244' : '#232526', paddingLeft: 16, paddingRight: 8, minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 10, boxShadow: '0 8px 24px rgba(0,0,0,0.2)' }}>
      <Icon name="checkCircle" size={20} color={c.soft} />
      <T t="subStrong" color="#FFFFFF" style={{ flex: 1, paddingVertical: 10 }}>{note.text}</T>
      {note.undo && (
        <Press hitSlop={8} onPress={() => { note.undo?.(); useOverlay.setState({ note: undefined }); }} style={{ paddingHorizontal: 14, height: 40, justifyContent: 'center' }}>
          <T t="subStrong" color={c.soft}>Undo</T>
        </Press>
      )}
    </Animated.View>
  );
}

/** Covers the change of colours with a quick fade when the theme or dark mode changes. */
function ThemeFade() {
  const c = useColors();
  const before = useRef(c);
  const [old, setOld] = useState(c.page);
  const o = useSharedValue(0);
  useEffect(() => {
    if (before.current === c) return;
    setOld(before.current.page);
    before.current = c;
    o.set(1);
    o.set(withTiming(0, { duration: 420 }));
  }, [c, o]);
  const a = useAnimatedStyle(() => ({ opacity: o.value }));
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: old }, a]} />;
}

export { ThemeFade, Toast, Modal };
