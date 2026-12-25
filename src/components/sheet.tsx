import { Fragment, useEffect, useId, useLayoutEffect, type ReactNode } from 'react';
import { BackHandler, KeyboardAvoidingView, Pressable, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { FadeIn, FadeOut, SlideInDown, SlideOutDown, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { create } from 'zustand';
import { useColors } from '@/theme';
import { SOFT, T } from './ui';

type Props = { open: boolean; onClose: () => void; title?: string; sub?: string; children: ReactNode };
const useSheets = create<Record<string, ReactNode>>()(() => ({}));

/** A sheet that slides up and can be pulled down to close. It is drawn at the root, above the tab bar. */
export function Sheet(p: Props) {
  const id = useId();
  useLayoutEffect(() => { useSheets.setState({ [id]: <Body {...p} /> }); });
  useLayoutEffect(() => () => useSheets.setState(({ [id]: _, ...rest }) => rest, true), [id]);
  return null;
}
export function SheetHost() {
  const all = useSheets();
  return Object.entries(all).map(([id, node]) => <Fragment key={id}>{node}</Fragment>);
}

function Body({ open, onClose, title, sub, children }: Props) {
  const c = useColors();
  const inset = useSafeAreaInsets();
  const y = useSharedValue(0);
  useEffect(() => {
    if (!open) return;
    y.set(0);
    const sub = BackHandler.addEventListener('hardwareBackPress', () => (onClose(), true));
    return () => sub.remove();
  }, [open, onClose, y]);
  const drag = Gesture.Pan()
    .onUpdate((e) => { y.set(Math.max(-12, e.translationY)); })
    .onEnd((e) => {
      if (e.translationY > 110 || e.velocityY > 900) scheduleOnRN(onClose);
      else y.set(withSpring(0, SOFT));
    });
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  if (!open) return null;
  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 10 }]}>
      <Animated.View entering={FadeIn.duration(200)} exiting={FadeOut.duration(180)} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.4)' }]}>
        <Pressable accessibilityLabel="Close" style={{ flex: 1 }} onPress={onClose} />
      </Animated.View>
      <KeyboardAvoidingView behavior="padding" pointerEvents="box-none" style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Animated.View entering={SlideInDown.springify().damping(22).stiffness(190)} exiting={SlideOutDown.duration(220)}>
          <Animated.View style={[{ backgroundColor: c.card, borderTopLeftRadius: 34, borderTopRightRadius: 34, padding: 20, paddingTop: 0, paddingBottom: inset.bottom + 60, marginBottom: -40, gap: 18 }, a]}>
            <GestureDetector gesture={drag}>
              <View style={{ paddingTop: 10, gap: 18 }}>
                <View style={{ alignSelf: 'center', width: 36, height: 5, borderRadius: 3, backgroundColor: c.line }} />
                {title && <View style={{ gap: 2 }}><T t="title">{title}</T>{sub && <T t="sub" c="slateDeep">{sub}</T>}</View>}
              </View>
            </GestureDetector>
            {children}
          </Animated.View>
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  );
}
