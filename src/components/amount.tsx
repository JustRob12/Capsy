import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { showTyped } from '@/domain/money';
import { useColors } from '@/theme';
import { SPRING } from '@/motion';
import { Rolling, T } from './ui';

/** The big amount above a keypad. It jumps a little with every key. */
export function Amount({ typed, hint, over, small }: { typed: string; hint?: string; over?: boolean; small?: boolean }) {
  const c = useColors();
  const k = useSharedValue(1);
  useEffect(() => { k.set(withSequence(withTiming(1.02, { duration: 70 }), withSpring(1, SPRING))); }, [typed, k]);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: k.value }] }));
  const back = useAnimatedStyle(() => ({ backgroundColor: withTiming(over ? c.overTint : c.tint, { duration: 220 }) }));
  return (
    <View style={{ alignItems: 'center', gap: 6 }}>
      <Animated.View style={a}><Rolling value={`₱${showTyped(typed || '0')}`} color={typed ? c.ink : c.slate} fit={330} /></Animated.View>
      {hint && (small ? <T t="foot" c="slateDeep" center>{hint}</T> : <Animated.View style={[{ borderRadius: 16, paddingHorizontal: 14, paddingVertical: 6 }, back]}><T t="subStrong" color={over ? c.over : c.deep} center>{hint}</T></Animated.View>)}
    </View>
  );
}
