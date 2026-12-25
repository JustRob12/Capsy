import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '@/theme';
import { Icon, type IconName } from './icon';
import { bump, Press, s, SPRING, T, tap } from './ui';

const TABS: { name: string; label: string; icon: IconName }[] = [
  { name: 'home', label: 'Home', icon: 'home' },
  { name: 'wallets', label: 'Wallets', icon: 'card' },
  { name: 'plan', label: 'Plan', icon: 'calendar' },
  { name: 'insights', label: 'Insights', icon: 'chart' },
];

function Tab({ tab, on, onPress }: { tab: (typeof TABS)[number]; on: boolean; onPress: () => void }) {
  const c = useColors();
  const pop = useSharedValue(on ? 1 : 0);
  useEffect(() => { pop.set(withSpring(on ? 1 : 0, { damping: 11, stiffness: 240 })); }, [on, pop]);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: 1 + pop.value * 0.1 }, { translateY: -pop.value }] }));
  return (
    <Pressable onPress={onPress} accessibilityRole="tab" accessibilityLabel={tab.label} accessibilityState={{ selected: on }} style={[s.center, { flex: 1, height: 56, gap: 2 }]}>
      <Animated.View style={a}><Icon name={tab.icon} size={22} color={on ? c.main : c.slateDeep} /></Animated.View>
      <T t="tab" c={on ? 'deep' : 'slateDeep'} allowFontScaling={false}>{tab.label}</T>
    </Pressable>
  );
}

type Props = Pick<BottomTabBarProps, 'state' | 'emitter' | 'navigateToTab'>;
export function TabBar({ state, emitter, navigateToTab }: Props) {
  const c = useColors();
  const inset = useSafeAreaInsets();
  const [w, setW] = useState(0);
  const each = (w - 8) / TABS.length;
  const pill = useAnimatedStyle(() => ({ transform: [{ translateX: withSpring(state.index * each, SPRING) }] }));
  const rise = useSharedValue(120);
  useEffect(() => { rise.set(withSpring(0, { damping: 17, stiffness: 120 })); }, [rise]);
  const up = useAnimatedStyle(() => ({ transform: [{ translateY: rise.value }], opacity: withTiming(1) }));
  const shadow = c.dark ? '0 6px 20px rgba(0,0,0,0.5)' : '0 6px 20px rgba(26,28,30,0.13)';
  return (
    <Animated.View pointerEvents="box-none" style={[{ position: 'absolute', left: 16, right: 16, bottom: Math.max(inset.bottom, 14) + 2, flexDirection: 'row', gap: 10, alignItems: 'center' }, up]}>
      <View onLayout={(e) => setW(e.nativeEvent.layout.width)} accessibilityRole="tablist" style={{ flex: 1, height: 64, borderRadius: 32, padding: 4, flexDirection: 'row', backgroundColor: c.card, boxShadow: shadow }}>
        {w > 0 && <Animated.View style={[{ position: 'absolute', left: 4, top: 4, width: each, height: 56, borderRadius: 28, backgroundColor: c.tint }, pill]} />}
        {TABS.map((t, i) => {
          const route = state.routes.find((r) => r.name === t.name);
          return (
            <Tab key={t.name} tab={t} on={state.index === i} onPress={() => {
              if (!route) return;
              const e = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (state.index !== i && !e.defaultPrevented) { tap(); navigateToTab(route.key); }
            }} />
          );
        })}
      </View>
      <Press silent scale={0.88} accessibilityLabel="Add an entry" onPress={() => { bump(); router.push('/add'); }} style={[s.center, { width: 64, height: 64, borderRadius: 32, backgroundColor: c.main, boxShadow: shadow }]}>
        <Icon name="plus" size={27} color="#FFFFFF" />
      </Press>
    </Animated.View>
  );
}
