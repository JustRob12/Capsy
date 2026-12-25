import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { SPRING } from '@/motion';
import { T } from './ui';

export function Slider({ label, value, onChange, colors, thumb }: { label: string; value: number; onChange: (v: number) => void; colors: [string, string, ...string[]]; thumb: string }) {
  const [w, setW] = useState(0);
  const room = Math.max(1, w - 36);
  const at = useSharedValue(value);
  const held = useSharedValue(1);
  useEffect(() => { at.set(value); }, [value, at]);
  const move = (x: number) => { 'worklet'; const v = Math.max(0, Math.min(1, (x - 18) / room)); at.set(v); scheduleOnRN(onChange, v); };
  const drag = Gesture.Pan().minDistance(0).onBegin((e) => { held.set(withSpring(1.12, SPRING)); move(e.x); }).onUpdate((e) => move(e.x)).onFinalize(() => { held.set(withSpring(1, SPRING)); });
  const a = useAnimatedStyle(() => ({ transform: [{ translateX: at.value * room }, { scale: held.value }] }));
  return (
    <View style={{ gap: 8 }}>
      <T t="subStrong">{label}</T>
      <GestureDetector gesture={drag}>
        <View onLayout={(e) => setW(e.nativeEvent.layout.width)} accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => onChange(Math.max(0, Math.min(1, value + (e.nativeEvent.actionName === 'increment' ? 0.05 : -0.05))))} style={{ height: 44, justifyContent: 'center' }}>
          <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ height: 32, borderRadius: 16 }} />
          <Animated.View style={[{ position: 'absolute', width: 36, height: 36, borderRadius: 18, borderWidth: 5, borderColor: '#FFFFFF', backgroundColor: thumb, boxShadow: '0 2px 8px rgba(0,0,0,0.25)' }, a]} />
        </View>
      </GestureDetector>
    </View>
  );
}
