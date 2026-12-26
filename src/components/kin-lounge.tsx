import { useEffect, useId } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { cancelAnimation, Easing, FadeIn, FadeOut, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Defs, Ellipse, G, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { HOP, SLOW } from '@/motion';
import { TYPE, useColors } from '@/theme';
import { bump } from './ui';

const W = 480;
const H = 384;
const LIMB = '#D95400';
const INK = '#232526';
const line = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
/** Paper and ink of each bill in the fan. */
const BILLS = [['#2E8B57', '#1F6B41'], ['#3DAA6D', '#1F7A4D'], ['#2E8B57', '#1F6B41'], ['#3DAA6D', '#1F7A4D'], ['#57BE85', '#1F7A4D']] as const;
/** Where the hand holds the fan: up in the air, or in front of the face when amounts are hidden. */
const HOLD = {
  cool: { x: 236, y: 138, arm: 'M236 196 C258 182 256 158 238 142', from: -35, to: -7 },
  hide: { x: 150, y: 268, arm: 'M232 214 C226 262 196 284 156 268', from: -5, to: 1 },
};
const share = (n: number, of: number) => `${(n / of) * 100}%`;

/**
 * Kin lying on its back with its legs crossed, in sunglasses, fanning itself with money.
 * Drawn on a 480 by 384 grid in layers like Kin, so only whole layers move. The level and the number show the streak.
 */
export function KinLounge({ width = 173, hidden, level = 0, count = 0, still }: { width?: number; hidden?: boolean; level?: number; count?: number; still?: boolean }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const rest = useReducedMotion() || still;
  const { dark } = useColors();
  const k = width / W;
  const shoe = dark ? '#8B9094' : '#3B3E40';
  const hold = HOLD[hidden ? 'hide' : 'cool'];

  const breath = useSharedValue(0);
  const fan = useSharedValue(0);
  const foot = useSharedValue(0);
  const slosh = useSharedValue(0);
  const glint = useSharedValue(0);
  const hop = useSharedValue(0);
  const fill = useSharedValue(0);
  useEffect(() => {
    if (rest) return;
    const sway = (duration: number) => withRepeat(withTiming(1, { duration, easing: Easing.inOut(Easing.sin) }), -1, true);
    breath.set(sway(2000));
    fan.set(sway(hidden ? 1000 : 670));
    foot.set(sway(1000));
    slosh.set(withRepeat(withTiming(1, { duration: 4000, easing: Easing.linear }), -1, false));
    glint.set(withRepeat(withSequence(withDelay(2600, withTiming(1, { duration: 450 })), withTiming(0, { duration: 650 })), -1));
    return () => [breath, fan, foot, slosh, glint].forEach((v) => { cancelAnimation(v); v.set(0); });
  }, [rest, hidden, breath, fan, foot, slosh, glint]);
  useEffect(() => { fill.set(withDelay(250, withSpring(level > 0 ? Math.max(0.15, Math.min(1, level)) : 0, SLOW))); }, [level, fill]);

  const whole = useAnimatedStyle(() => ({ transform: [{ translateY: (-breath.value * 4 - hop.value * 20) * k }, { rotate: `${8 + breath.value * 2}deg` }] }));
  const kick = useAnimatedStyle(() => ({ transform: [{ rotate: `${foot.value * 16 - 7}deg` }] }));
  const flutter = useAnimatedStyle(() => ({ transform: [{ rotate: `${hold.from + fan.value * (hold.to - hold.from)}deg` }] }), [hold]);
  // Turned back by as much as the body leans, so the liquid stays level.
  const liquid = useAnimatedStyle(() => ({ transform: [{ rotate: `${-7 - breath.value * 2}deg` }, { translateX: -slosh.value * 180 * k }, { translateY: (1 - fill.value) * 190 * k }] }));
  const shine = useAnimatedStyle(() => ({ opacity: 0.45 + glint.value * 0.5 }));

  const play = () => {
    bump();
    hop.set(withSequence(withTiming(1, HOP.up), withTiming(0, HOP.down)));
  };
  const layer = { position: 'absolute', left: 0, top: 0, width, height: H * k } as const;
  const art = { width, height: H * k, viewBox: `0 0 ${W} ${H}` };
  const pivot = (x: number, y: number) => ({ transformOrigin: `${share(x, W)} ${share(y, H)}` });

  return (
    <Pressable onPress={play} accessibilityRole="image" accessibilityLabel="Your capsule, relaxing" style={{ width, height: H * k }}>
      <Animated.View style={[layer, pivot(200, 300), whole]}>
        <View style={layer}>
          <Svg {...art}>
            <Path d="M96 190 C58 160 22 176 34 214 C38 226 52 232 66 230" stroke={LIMB} strokeWidth={18} {...line} />
            <Path d="M318 238 C346 196 366 164 384 140 C396 180 402 220 410 268 M318 236 C322 184 332 152 346 134 C364 127 384 129 404 133" stroke={LIMB} strokeWidth={21} {...line} />
            <Path d="M392 286 C392 264 440 262 442 286 Z" fill={shoe} />
          </Svg>
        </View>
        <Animated.View style={[layer, pivot(406, 134), kick]}>
          <Svg {...art}><Path d="M402 148 C386 126 404 86 428 94 C436 112 432 142 426 150 Z" fill={shoe} /></Svg>
        </Animated.View>
        <View style={layer}>
          <Svg {...art}>
            <Defs><LinearGradient id={`b${id}`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#FFC79E" /><Stop offset="1" stopColor="#FF9E5E" /></LinearGradient></Defs>
            <Rect x={53} y={160} width={294} height={180} rx={90} fill={`url(#b${id})`} />
          </Svg>
        </View>
        <View style={{ position: 'absolute', left: 63 * k, top: 170 * k, width: 274 * k, height: 160 * k, borderRadius: 80 * k, overflow: 'hidden', backgroundColor: '#FFECDF' }}>
          <Animated.View style={[{ position: 'absolute', left: -60 * k, top: 0, width: 600 * k, height: 260 * k, transformOrigin: `${share(197, 600)} ${share(80, 260)}` }, liquid]}>
            <Svg width={600 * k} height={260 * k} viewBox="0 0 600 260">
              <Defs><LinearGradient id={`l${id}`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#FF8A3B" /><Stop offset="0.75" stopColor="#EA5F00" /></LinearGradient></Defs>
              <Path d="M0 12 C30 2 60 2 90 12 S150 22 180 12 S240 2 270 12 S330 22 360 12 S420 2 450 12 S510 22 540 12 S580 2 600 8 V260 H0 Z" fill="#FFB988" />
              <Path d="M0 23 C30 33 60 33 90 23 S150 13 180 23 S240 33 270 23 S330 13 360 23 S420 33 450 23 S510 13 540 23 S580 33 600 27 V260 H0 Z" fill={`url(#l${id})`} />
              {[0, 180, 360].map((x) => <G key={x} fill="#FFB37D"><Ellipse cx={x + 60} cy={78} rx={6} ry={6} /><Ellipse cx={x + 76} cy={100} rx={4} ry={4} /></G>)}
            </Svg>
          </Animated.View>
        </View>
        <View style={layer}>
          <Svg {...art}>
            <Path d="M88 214 C96 198 110 188 134 186 H168" stroke="#FFFFFF" strokeWidth={10} {...line} />
            <G transform="rotate(-5 140 236)">
              <Ellipse cx={86} cy={256} rx={12} ry={8} fill="#FFA06B" /><Ellipse cx={194} cy={256} rx={12} ry={8} fill="#FFA06B" />
              <Path d="M122 262 Q142 277 160 258" stroke={INK} strokeWidth={5.5} {...line} />
              <Path d="M66 214 L90 216 M190 216 L214 212 M130 216 Q140 209 150 216" stroke={INK} strokeWidth={6} {...line} />
              <Path d="M84 206 H136 C138 232 128 244 110 244 C92 244 82 232 84 206 Z M144 206 H196 C198 232 188 244 170 244 C152 244 142 232 144 206 Z" fill={INK} />
            </G>
            <Ellipse cx={286} cy={262} rx={31} ry={31} fill={count ? '#FFFFFF' : '#EA5F00'} />
            <SvgText x={286} y={count > 99 ? 272 : 275} fontSize={count > 99 ? 27 : 36} textAnchor="middle" fill={count ? '#EA5F00' : '#FFFFFF'} fontFamily={TYPE.title.fontFamily} fontWeight="800">{String(count)}</SvgText>
          </Svg>
        </View>
        <Animated.View style={[layer, shine]}>
          <Svg {...art}><Path transform="rotate(-5 140 236)" d="M95 215 L103 230 M155 215 L163 230" stroke="#FFFFFF" strokeWidth={5} {...line} /></Svg>
        </Animated.View>
        <Animated.View key={hidden ? 'hide' : 'cool'} entering={FadeIn.duration(260)} exiting={FadeOut.duration(180)} style={layer}>
          <View style={layer}><Svg {...art}><Path d={hold.arm} stroke={LIMB} strokeWidth={18} {...line} /></Svg></View>
          <Animated.View style={[layer, pivot(hold.x, hold.y), flutter]}>
            <Svg {...art}>
              {BILLS.map(([paper, ink], i) => (
                <G key={i} transform={`translate(${hold.x} ${hold.y}) rotate(${i * 26 - 52})`}>
                  <Rect x={-19} y={-104} width={38} height={86} rx={6} fill={paper} stroke="#FFFFFF" strokeWidth={3} />
                  <Ellipse cx={0} cy={-66} rx={11.5} ry={11.5} fill="#FFFFFF" fillOpacity={0.92} />
                  <Path d="M-3 -59 V-73 H1 A4 4 0 0 1 1 -65 H-3 M-7 -71 H7" stroke={ink} strokeWidth={2.4} {...line} />
                  <Path d="M-11 -94 H-3 M3 -30 H11" stroke="#FFFFFF" strokeOpacity={0.8} strokeWidth={3} {...line} />
                </G>
              ))}
              <Ellipse cx={hold.x} cy={hold.y} rx={17} ry={16} fill="#FF954D" />
            </Svg>
          </Animated.View>
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}
