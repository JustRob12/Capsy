import { useEffect, useId, useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { TYPE } from '@/theme';
import { HOP, SLOW } from '@/motion';
import { bump } from './ui';

export type Pose = 'wave' | 'happy' | 'low' | 'listen' | 'hide' | 'sleep' | 'coin';
const HANG = 'M116 226 C88 238 84 262 88 280';
const UP = 'M116 214 C88 200 74 174 70 146';
const WAVE = 'M116 220 C88 208 72 182 66 156';
const HIPS = 'M116 226 C92 244 92 268 116 272';
/** Low enough that no liquid shows at the bottom. */
const EMPTY = -0.16;
const FLIP = 'matrix(-1 0 0 1 400 0)';

/**
 * Kin, the capsule. The level inside (0 to 1) and the number on the badge both show the streak.
 * Drawn on a 400 by 400 grid in layers, so each part can move without redrawing the others.
 */
export function Kin({ size = 160, pose = 'wave', level = 0, count = 0, onColor = false, still }: { size?: number; pose?: Pose; level?: number; count?: number; onColor?: boolean; still?: boolean }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const reduce = useReducedMotion() || still;
  const [joy, setJoy] = useState(false);
  const k = size / 400;
  const limb = onColor ? '#8E3900' : '#D95400';
  const hand = onColor ? '#FFD9BD' : '#FF954D';
  const foot = onColor ? '#3A1A08' : '#3B3E40';
  const mood: Pose = joy ? 'happy' : pose;

  const bob = useSharedValue(0);
  const arm = useSharedValue(0);
  const blink = useSharedValue(1);
  const slosh = useSharedValue(0);
  const fill = useSharedValue(EMPTY);
  const jump = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    const ease = Easing.inOut(Easing.sin);
    bob.set(withRepeat(withTiming(1, { duration: pose === 'sleep' ? 2400 : 1500, easing: ease }), -1, true));
    slosh.set(withRepeat(withTiming(1, { duration: 3200, easing: Easing.linear }), -1, false));
    blink.set(withRepeat(withDelay(2800, withSequence(withTiming(0.08, { duration: 80 }), withTiming(1, { duration: 120 }))), -1));
    if (pose === 'wave' || pose === 'happy') arm.set(withDelay(500, withRepeat(withSequence(withRepeat(withTiming(1, { duration: 240, easing: ease }), 6, true), withDelay(2600, withTiming(0, { duration: 10 }))), -1)));
    return () => [bob, slosh, blink, arm].forEach((v) => { cancelAnimation(v); v.set(v === blink ? 1 : 0); });
  }, [pose, reduce, bob, slosh, blink, arm]);
  useEffect(() => { fill.set(withDelay(250, withSpring(level > 0 ? Math.max(0.1, Math.min(1, level)) : EMPTY, SLOW))); }, [level, fill]);

  const whole = useAnimatedStyle(() => ({ transform: [{ translateY: (-bob.value * 5 - jump.value * 34) * k }, { scaleX: 1 - bob.value * 0.012 + jump.value * 0.02 }, { scaleY: 1 + bob.value * 0.014 }] }));
  const shade = useAnimatedStyle(() => ({ opacity: 1 - jump.value * 0.5, transform: [{ scale: 1 - bob.value * 0.05 - jump.value * 0.25 }] }));
  const wave = useAnimatedStyle(() => ({ transform: [{ rotate: `${arm.value * 16 - 4}deg` }] }));
  const lids = useAnimatedStyle(() => ({ transform: [{ scaleY: blink.value }] }));
  const liquid = useAnimatedStyle(() => ({ transform: [{ translateX: -slosh.value * 180 * k }, { translateY: (1 - fill.value) * 236 * k }] }));

  const play = () => {
    bump();
    setJoy(true);
    jump.set(withSequence(withTiming(1, HOP.up), withTiming(0, HOP.down)));
    setTimeout(() => setJoy(false), 1100);
  };
  const line = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  const layer = { position: 'absolute', left: 0, top: 0, width: size, height: size } as const;
  const art = { width: size, height: size, viewBox: '0 0 400 400' };
  const moving = mood === 'wave' || mood === 'happy' || mood === 'coin';
  const glad = mood === 'happy' || mood === 'coin';
  const leftArm = mood === 'happy' ? UP : WAVE;

  return (
    <Pressable onPress={play} accessibilityRole="image" accessibilityLabel="Your capsule" style={{ width: size, height: size }}>
      <Animated.View style={[layer, { transformOrigin: '50% 92%' }, shade]}>
        <Svg {...art}>
          <Defs><RadialGradient id={`s${id}`} cx="0.5" cy="0.5" r="0.5"><Stop offset="0" stopColor="#5F2A00" stopOpacity={onColor ? 0.35 : 0.28} /><Stop offset="1" stopColor="#5F2A00" stopOpacity={0} /></RadialGradient></Defs>
          <Ellipse cx={200} cy={370} rx={98} ry={15} fill={`url(#s${id})`} />
        </Svg>
      </Animated.View>
      <Animated.View style={[layer, { transformOrigin: '50% 90%' }, whole]}>
        <View style={layer}>
          <Svg {...art}>
            {['', FLIP].map((t) => (
              <G key={t} transform={t || undefined}>
                <Path d="M172 326 V356" stroke={limb} strokeWidth={20} {...line} />
                <Path d="M144 366 C142 348 184 344 186 366 Z" fill={foot} />
              </G>
            ))}
            {mood === 'happy' ? null : mood === 'low' ? (
              ['', FLIP].map((t) => (
                <G key={t} transform={t || undefined}>
                  <Path d={HIPS} stroke={limb} strokeWidth={18} {...line} />
                  <Ellipse cx={118} cy={272} rx={14} ry={14} fill={hand} />
                </G>
              ))
            ) : mood !== 'hide' ? (
              <>
                <G transform={FLIP}><Path d={HANG} stroke={limb} strokeWidth={18} {...line} /><Ellipse cx={88} cy={284} rx={15} ry={15} fill={hand} /></G>
                {mood === 'sleep' && <><Path d={HANG} stroke={limb} strokeWidth={18} {...line} /><Ellipse cx={88} cy={284} rx={15} ry={15} fill={hand} /></>}
                {mood === 'listen' && <Path d="M116 232 C70 226 62 180 98 160" stroke={limb} strokeWidth={18} {...line} />}
              </>
            ) : null}
          </Svg>
        </View>
        {moving && (
          <Animated.View style={[layer, { transformOrigin: '29% 54%' }, wave]}>
            <Svg {...art}><Path d={leftArm} stroke={limb} strokeWidth={18} {...line} /><Ellipse cx={mood === 'happy' ? 70 : 65} cy={mood === 'happy' ? 142 : 152} rx={15} ry={15} fill={hand} />{mood === 'coin' && <><Ellipse cx={56} cy={118} rx={30} ry={30} fill="#FF954D" /><Ellipse cx={56} cy={118} rx={23} ry={23} fill="#FFB988" /><Path d="M51 131 V106 H58 A7.5 7.5 0 0 1 58 121 H51 M44 110 H69 M44 116.5 H69" stroke="#FFFFFF" strokeWidth={4.5} {...line} /></>}</Svg>
          </Animated.View>
        )}
        {mood === 'happy' && (
          <View style={layer}><Svg {...art}><G transform={FLIP}><Path d={UP} stroke={limb} strokeWidth={18} {...line} /><Ellipse cx={70} cy={142} rx={15} ry={15} fill={hand} /></G></Svg></View>
        )}
        <View style={layer}>
          <Svg {...art}>
            <Defs><LinearGradient id={`b${id}`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={onColor ? '#FFFFFF' : '#FFC79E'} /><Stop offset="1" stopColor={onColor ? '#FFE3CE' : '#FF9E5E'} /></LinearGradient></Defs>
            <Rect x={110} y={44} width={180} height={294} rx={90} fill={`url(#b${id})`} />
          </Svg>
        </View>
        <View style={{ position: 'absolute', left: 120 * k, top: 54 * k, width: 160 * k, height: 274 * k, borderRadius: 80 * k, overflow: 'hidden', backgroundColor: '#FFECDF' }}>
          <Animated.View style={[{ position: 'absolute', left: -10 * k, top: 10 * k, width: 540 * k, height: 300 * k }, liquid]}>
            <Svg width={540 * k} height={300 * k} viewBox="0 0 540 300">
              <Defs><LinearGradient id={`l${id}`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#FF8A3B" /><Stop offset="1" stopColor="#EA5F00" /></LinearGradient></Defs>
              <Path d="M0 12 C30 -2 60 -2 90 12 S150 26 180 12 S240 -2 270 12 S330 26 360 12 S420 -2 450 12 S510 26 540 12 V300 H0 Z" fill="#FFB988" />
              <Path d="M0 24 C30 38 60 38 90 24 S150 10 180 24 S240 38 270 24 S330 10 360 24 S420 38 450 24 S510 10 540 24 V300 H0 Z" fill={`url(#l${id})`} />
              {[0, 180, 360].map((x) => <G key={x} fill="#FFB37D"><Ellipse cx={x + 130} cy={62} rx={6} ry={6} /><Ellipse cx={x + 142} cy={82} rx={4} ry={4} /><Ellipse cx={x + 38} cy={108} rx={5} ry={5} /></G>)}
            </Svg>
          </Animated.View>
        </View>
        <View style={layer}>
          <Svg {...art}>
            <Path d="M138 190 V136 C138 112 148 92 164 82" stroke="#FFFFFF" strokeWidth={11} {...line} />
            <Ellipse cx={148} cy={184} rx={13} ry={8.5} fill="#FFA06B" /><Ellipse cx={252} cy={184} rx={13} ry={8.5} fill="#FFA06B" />
            {glad ? (
              <>
                <Path d="M155 162.75 Q170 138.75 185 162.75 M215 162.75 Q230 138.75 245 162.75" stroke="#232526" strokeWidth={7.5} {...line} />
                <Path d="M184 176 Q200 181 216 176 C216 199.6 184 199.6 184 176 Z" fill="#5A1F05" /><Ellipse cx={200} cy={188.9} rx={7.2} ry={3.5} fill="#FF954D" />
              </>
            ) : mood === 'sleep' ? (
              <>
                <Path d="M156 156 Q170 170 184 156 M216 156 Q230 170 244 156" stroke="#232526" strokeWidth={7} {...line} /><Ellipse cx={200} cy={184} rx={7} ry={8} fill="#5A1F05" />
                <Path d="M304 96 H326 L304 122 H326" stroke={onColor ? '#FFFFFF' : '#EA5F00'} strokeWidth={8} {...line} />
              </>
            ) : mood === 'low' ? (
              <Path d="M156.5 132.75 L180.5 124.5 M243.5 132.75 L219.5 124.5 M188.8 186 Q200 174 211.2 186" stroke="#232526" strokeWidth={5.5} {...line} />
            ) : (
              <Path d="M184 178 Q200 194 216 178" stroke="#232526" strokeWidth={5.5} {...line} />
            )}
            <Ellipse cx={200} cy={268} rx={32} ry={32} fill={count ? '#FFFFFF' : '#EA5F00'} />
            <SvgText x={200} y={count > 99 ? 278 : 281} fontSize={count > 99 ? 28 : 37} textAnchor="middle" fill={count ? '#EA5F00' : '#FFFFFF'} fontFamily={TYPE.title.fontFamily} fontWeight="800">{String(count)}</SvgText>
          </Svg>
        </View>
        {!glad && mood !== 'sleep' && (
          <Animated.View style={[layer, { transformOrigin: '50% 39%' }, lids]}>
            <Svg {...art}>
              {[170, 230].map((x) => <G key={x}><Ellipse cx={x} cy={156} rx={12.9} ry={16.2} fill="#232526" /><Ellipse cx={x + 4.2} cy={150} rx={4.5} ry={5.1} fill="#fff" /><Ellipse cx={x - 3.75} cy={162.3} rx={2.1} ry={2.1} fill="#fff" /></G>)}
            </Svg>
          </Animated.View>
        )}
        {(mood === 'listen' || mood === 'hide') && (
          <View style={layer}>
            <Svg {...art}>
              {mood === 'listen' ? (
                <><Ellipse cx={100} cy={158} rx={15} ry={17} fill={hand} /><Path d="M70 132 Q58 154 68 178 M46 118 Q28 152 42 190" stroke={hand} strokeWidth={8} {...line} /></>
              ) : (
                <>
                  <Path d="M116 236 C84 214 104 160 156 158" stroke={limb} strokeWidth={18} {...line} /><Ellipse cx={166} cy={156} rx={20} ry={19} fill={hand} />
                  <G transform={FLIP}><Path d="M116 236 C84 222 98 184 146 184" stroke={limb} strokeWidth={18} {...line} /><Ellipse cx={156} cy={182} rx={20} ry={18} fill={hand} /></G>
                </>
              )}
            </Svg>
          </View>
        )}
      </Animated.View>
    </Pressable>
  );
}
