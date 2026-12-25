import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useColors } from '@/theme';

const Line = Animated.createAnimatedComponent(Path);
const End = Animated.createAnimatedComponent(Circle);
/** A made up map, only to show the idea. The route draws itself. */
export function TripMap({ height = 200 }: { height?: number }) {
  const c = useColors();
  const p = useSharedValue(0);
  useEffect(() => { p.set(withDelay(350, withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.cubic) }))); }, [p]);
  const route = useAnimatedProps(() => ({ strokeDashoffset: (1 - p.value) * 420 }));
  const end = useAnimatedProps(() => ({ r: Math.max(0, (p.value - 0.85) / 0.15) * 13 }));
  const road = { stroke: c.dark ? '#34383A' : '#FFFFFF', strokeWidth: 10, fill: 'none' };
  return (
    <View style={{ height, borderRadius: 26, overflow: 'hidden', backgroundColor: c.dark ? '#24272A' : '#E9ECEE' }}>
      <Svg width="100%" height="100%" viewBox="0 0 370 200" preserveAspectRatio="xMidYMid slice">
        <Rect x={28} y={18} width={58} height={42} rx={12} fill={c.dark ? '#26382D' : '#DCE9DC'} /><Rect x={236} y={12} width={78} height={44} rx={12} fill={c.dark ? '#26382D' : '#DCE9DC'} />
        <Path d="M0 176 C90 160 140 200 240 184 S340 180 370 170 V200 H0 Z" fill={c.dark ? '#1E3340' : '#D3E0EA'} />
        <Path d="M0 84 H370 M0 138 C120 130 240 146 370 134 M112 0 V200 M218 0 C226 80 214 140 224 200 M330 0 V200" {...road} />
        <Line d="M60 136 C120 128 104 84 128 84 H196 C220 84 200 34 232 34 H304" stroke={c.main} strokeWidth={6} fill="none" strokeLinecap="round" strokeDasharray={[420, 420]} animatedProps={route} />
        <Circle cx={60} cy={136} r={10} fill={c.slate} stroke="#FFFFFF" strokeWidth={4} />
        <End cx={304} cy={34} fill="#FFFFFF" stroke={c.main} strokeWidth={7} animatedProps={end} />
      </Svg>
    </View>
  );
}
