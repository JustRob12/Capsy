import { View } from 'react-native';
import Animated, { useAnimatedStyle, withSpring, withTiming } from 'react-native-reanimated';
import { Icon } from '@/components/icon';
import { Card, Press, s, Screen, T } from '@/components/ui';
import type { Look, ThemeName } from '@/domain/types';
import { useStore } from '@/store';
import { THEMES, useColors } from '@/theme';

const corners = (side?: 'left' | 'right') => ({ borderTopLeftRadius: side === 'right' ? 0 : 7, borderBottomLeftRadius: side === 'right' ? 0 : 7, borderTopRightRadius: side === 'left' ? 0 : 7, borderBottomRightRadius: side === 'left' ? 0 : 7 });
function Preview({ look, on, onPress }: { look: Look; on: boolean; onPress: () => void }) {
  const c = useColors();
  const ring = useAnimatedStyle(() => ({ borderColor: withTiming(on ? c.main : c.card, { duration: 200 }), transform: [{ scale: withSpring(on ? 1 : 0.95, { damping: 12, stiffness: 240 }) }] }));
  const tick = useAnimatedStyle(() => ({ transform: [{ scale: withSpring(on ? 1 : 0, { damping: 10, stiffness: 260 }) }] }));
  const half = (dark: boolean, side?: 'left' | 'right') => (
    <View style={{ flex: 1, backgroundColor: dark ? '#0F1011' : '#F4F5F6', paddingVertical: 9, gap: 6, paddingLeft: side === 'right' ? 0 : 8, paddingRight: side === 'left' ? 0 : 8 }}>
      <View style={[{ flex: 1, backgroundColor: c.main }, corners(side)]} />
      {[0, 1].map((i) => <View key={i} style={[{ flex: 1, backgroundColor: dark ? '#2B2E30' : '#FFFFFF' }, corners(side)]} />)}
    </View>
  );
  const label = { light: 'Light', dark: 'Dark', auto: 'Automatic' }[look];
  return (
    <Press onPress={onPress} accessibilityLabel={label} accessibilityState={{ selected: on }} style={{ alignItems: 'center', gap: 8, width: 104 }}>
      <Animated.View style={[{ borderWidth: 3, borderRadius: 22, padding: 2 }, ring]}><View style={{ width: 78, height: 126, borderRadius: 16, overflow: 'hidden', flexDirection: 'row', borderWidth: 1, borderColor: c.line }}>{look === 'auto' ? <>{half(false, 'left')}{half(true, 'right')}</> : half(look === 'dark')}</View></Animated.View>
      <T t="subStrong">{label}</T>
      <View style={[s.center, { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: on ? c.main : c.slate }]}><Animated.View style={[s.center, { width: 24, height: 24, borderRadius: 12, backgroundColor: c.main }, tick]}><Icon name="check" size={13} color="#FFFFFF" /></Animated.View></View>
    </Press>
  );
}
function Swatch({ name, on, onPress }: { name: ThemeName; on: boolean; onPress: () => void }) {
  const color = THEMES[name].main;
  const c = useColors();
  const ring = useAnimatedStyle(() => ({ transform: [{ scale: withSpring(on ? 1 : 0.7, { damping: 11, stiffness: 240 }) }], opacity: withTiming(on ? 1 : 0) }));
  return (
    <Press onPress={onPress} accessibilityLabel={name} accessibilityState={{ selected: on }} style={{ alignItems: 'center', gap: 8, flex: 1 }}>
      <View style={[s.center, { width: 54, height: 54 }]}><Animated.View style={[{ position: 'absolute', width: 54, height: 54, borderRadius: 27, borderWidth: 3, borderColor: color }, ring]} /><View style={[s.center, { width: 42, height: 42, borderRadius: 21, backgroundColor: color }]}>{on && <Icon name="check" size={18} color="#FFFFFF" />}</View></View>
      <T t="footStrong" color={on ? c.ink : c.slateDeep}>{name}</T>
    </Press>
  );
}
export default function Appearance() {
  const { look, theme } = useStore((x) => x.settings);
  const { set } = useStore.getState();
  return (
    <Screen title="Appearance">
      <Card i={0} style={{ gap: 16 }}><T t="headline">Look</T><View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>{(['light', 'dark', 'auto'] as const).map((l) => <Preview key={l} look={l} on={l === look} onPress={() => set({ look: l })} />)}</View><T t="foot" c="slateDeep">Automatic follows your phone.</T></Card>
      <Card i={1} style={{ gap: 16 }}><T t="headline">Theme color</T><View style={{ flexDirection: 'row' }}>{(Object.keys(THEMES) as ThemeName[]).map((n) => <Swatch key={n} name={n} on={n === theme} onPress={() => set({ theme: n })} />)}</View><T t="foot" c="slateDeep">Changes buttons, icons and the Home screen. Wallet cards keep their own colors.</T></Card>
    </Screen>
  );
}
