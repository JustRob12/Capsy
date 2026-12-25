import { memo, useEffect, useId, useMemo, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Defs, Ellipse, G, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { TYPE } from '@/theme';
import { HOP } from '@/motion';
import { bump } from './ui';

export type Play = 'lounge' | 'juggle' | 'sit' | 'peek' | 'dance' | 'nap';
export const PLAYS: Play[] = ['lounge', 'juggle', 'sit', 'peek', 'dance'];
/** The space the capsule may use, and how far above the card it starts. It never reaches the buttons at the top. */
export const STAGE = { width: 168, height: 172, above: 132 };
/** The capsule is drawn a little smaller on Home, with its feet still on the card. */
export const KIN_SCALE = 0.85;

const LIMB = '#8E3900', HAND = '#FFD9BD', FOOT = '#3A1A08', INK = '#232526', GRIP = '#FFB27D';

/** Seconds and a value. Steps ease in and out unless they are marked as even. */
type Key = [at: number, value: number, even?: boolean];
type Tracks = { x?: Key[]; y?: Key[]; r?: Key[]; sx?: Key[]; sy?: Key[]; o?: Key[] };
type Part = { pivot: [number, number]; art?: ReactNode; move?: Tracks; kids?: Part[]; clip?: { x: number; y: number; w: number; h: number; r: number } };
type Scene = { time: number; scale: number; x: number; y: number; back?: Part[]; front?: Part[] };
type Look = { level: number; count: number; id: string };

const valueAt = (keys: Key[], t: number) => {
  'worklet';
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++)
    if (t <= keys[i][0]) {
      const [a, from] = keys[i - 1];
      const [b, to, even] = keys[i];
      const u = (t - a) / (b - a || 1);
      return from + (to - from) * (even ? u : (1 - Math.cos(Math.PI * u)) / 2);
    }
  return keys[keys.length - 1][1];
};
/** Starts and ends a track exactly with the scene, so it repeats without a jump. */
const cut = (keys: Key[], time: number): Key[] => [[0, valueAt(keys, 0)], ...keys.filter((k) => k[0] > 0.001 && k[0] < time - 0.001), [time, valueAt(keys, time), keys.find((k) => k[0] >= time)?.[2]]];
const sway = (a: number, b: number, time: number, every: number, shift = 0) => {
  const keys: Key[] = [];
  for (let t = -shift * every, i = 0; t <= time + every; t += every / 2, i++) keys.push([t, i % 2 ? b : a]);
  return cut(keys, time);
};
const blinks = (time: number): Key[] => [[0, 1], [1.5, 1], [1.58, 0.08], [1.7, 1], [time - 0.7, 1], [time - 0.62, 0.08], [time - 0.5, 1], [time, 1]];

const line = (d: string, color: string, w: number) => <Path key={d} d={d} stroke={color} strokeWidth={w} fill="none" strokeLinecap="round" strokeLinejoin="round" />;
const oval = (x: number, y: number, rx: number, ry: number, color: string) => <Ellipse key={`${x} ${y} ${rx}`} cx={x} cy={y} rx={rx} ry={ry} fill={color} />;
const part = (pivot: [number, number], art: ReactNode, move?: Tracks, kids?: Part[]): Part => ({ pivot, art, move, kids });
/** The same x on the other side of the body. */
const side = (s: number) => (x: number) => (s > 0 ? x : 400 - x);

const eye = (x: number) => <G key={x}>{oval(x, 156, 12.9, 16.2, INK)}{oval(x + 4.2, 150, 4.5, 5.1, '#fff')}{oval(x - 3.75, 162.3, 2.1, 2.1, '#fff')}</G>;
const MOUTH = {
  smile: line('M184 178 Q200 194 216 178', INK, 5.5),
  open: <><Path d="M184 176 Q200 181 216 176 C216 199.6 184 199.6 184 176 Z" fill="#5A1F05" />{oval(200, 188.9, 7.2, 3.5, '#FF954D')}</>,
  nap: <>{oval(200, 184, 7, 8, '#5A1F05')}{line('M156 156 Q170 170 184 156 M216 156 Q230 170 244 156', INK, 7)}</>,
};
type Face = { mouth: keyof typeof MOUTH; eyes?: Tracks; move?: Tracks };
const face = (f: Face, time: number, shift?: [number, number]): Part => {
  const p: Part = part([200, 165], <>{oval(148, 184, 13, 8.5, '#FFA06B')}{oval(252, 184, 13, 8.5, '#FFA06B')}{MOUTH[f.mouth]}</>, f.move, f.mouth === 'nap' ? undefined : [part([200, 156], <>{eye(170)}{eye(230)}</>, { sy: blinks(time), ...f.eyes })]);
  return shift ? { pivot: [200, 165], move: { x: [[0, shift[0]]], y: [[0, shift[1]]] }, kids: [p] } : p;
};
const wave = (y: number) => `M-140 ${y} C-110 ${y - 14} -80 ${y - 14} -50 ${y} S10 ${y + 14} 40 ${y} S100 ${y - 14} 130 ${y} S190 ${y + 14} 220 ${y} S280 ${y - 14} 310 ${y} S370 ${y + 14} 400 ${y} S460 ${y - 14} 540 ${y} V640 H-140 Z`;
const liquid = (y: number, time: number, pivot: [number, number], id: string): Part =>
  part(pivot, <>
    <Defs><LinearGradient id={`l${id}`} gradientUnits="userSpaceOnUse" x1="0" y1={y} x2="0" y2="330"><Stop offset="0" stopColor="#FF8A3B" /><Stop offset="1" stopColor="#EA5F00" /></LinearGradient></Defs>
    <Path d={wave(y - 8)} fill="#FFB988" /><Path d={wave(y + 6)} fill={`url(#l${id})`} />{oval(232, y + 42, 6, 6, '#FFB37D')}{oval(246, y + 62, 4, 4, '#FFB37D')}{oval(150, y + 90, 5, 5, '#FFB37D')}
  </>, { r: sway(-4, 4, time, time / 2), x: sway(-18, 18, time, time / 2, 0.25) });
const badge = (x: number, y: number, { count }: Look) =>
  part([x, y], <>{oval(x, y, 32, 32, '#fff')}<SvgText x={x} y={y + (count > 99 ? 10 : 13)} fontSize={count > 99 ? 28 : 37} textAnchor="middle" fill="#EA5F00" fontFamily={TYPE.title.fontFamily} fontWeight="800">{String(count)}</SvgText></>);
const shell = (rect: { x: number; y: number; width: number; height: number }, id: string) =>
  part([200, 191], <><Defs><LinearGradient id={`s${id}`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#FFFFFF" /><Stop offset="1" stopColor="#FFE3CE" /></LinearGradient></Defs><Rect {...rect} rx={90} fill={`url(#s${id})`} /></>);
const upright = (time: number, f: Face, k: Look): Part[] => [
  shell({ x: 110, y: 44, width: 180, height: 294 }, k.id),
  { pivot: [200, 191], clip: { x: 120, y: 54, w: 160, h: 274, r: 80 }, kids: [liquid(62 + (1 - k.level) * 236, time, [200, 191], k.id)] },
  part([151, 136], line('M138 190 V136 C138 112 148 92 164 82', '#FFFFFF', 11)),
  face(f, time),
  badge(200, 268, k),
];
const flat = (time: number, f: Face, k: Look): Part[] => [
  shell({ x: 53, y: 160, width: 294, height: 180 }, k.id),
  { pivot: [200, 250], clip: { x: 63, y: 170, w: 274, h: 160, r: 80 }, kids: [liquid(184 + (1 - k.level) * 122, time, [200, 250], k.id)] },
  part([120, 190], line('M84 226 C90 204 106 190 132 186 H176', '#FFFFFF', 11)),
  face(f, time, [-70, 88]),
  badge(276, 256, k),
];
const legs = (left?: Tracks, right?: Tracks) =>
  ([[1, left], [-1, right]] as const).map(([s, move]) => {
    const X = side(s);
    return part([X(172), 326], <>{line(`M${X(172)} 322 V356`, LIMB, 20)}<Path d={`M${X(144)} 366 C${X(142)} 348 ${X(184)} 344 ${X(186)} 366 Z`} fill={FOOT} /></>, move);
  });
const shadow = (x: number, y: number, rx: number) => part([x, y], <Ellipse cx={x} cy={y} rx={rx} ry={13} fill="#5F2A00" fillOpacity={0.2} />);

const SCENES: Record<Play, (k: Look) => Scene> = {
  lounge: (k) => {
    const time = 4;
    const leg = (x: number, y: number, shift: number) => part([x, y], <>{line(`M${x} ${y} C${x + 34} ${y} ${x + 42} ${y - 22} ${x + 38} ${y - 52}`, LIMB, 20)}<Path d={`M${x + 18} ${y - 56} C${x + 20} ${y - 76} ${x + 60} ${y - 78} ${x + 62} ${y - 54} Z`} fill={FOOT} /></>, { r: sway(-16, 14, time, 1, shift) });
    return { time, scale: 0.4, x: 233, y: 115, front: [
      shadow(200, 342, 150), leg(318, 236, 0), leg(328, 262, 0.5),
      part([200, 340], null, { sy: sway(1, 1.03, time, 2) }, flat(time, { mouth: 'smile', move: { r: sway(-4, 4, time, 4), y: sway(0, -3, time, 2) }, eyes: { x: [[0, 0], [0.6, 0], [0.9, -7], [2.2, -7], [2.5, 5], [3.6, 5], [3.9, 0], [time, 0]] } }, k)),
      part([130, 340], <>{line('M66 334 C46 322 52 300 78 298', LIMB, 18)}{line('M196 334 C214 322 208 300 184 298', LIMB, 18)}{oval(84, 296, 16, 14, HAND)}{oval(178, 296, 16, 14, HAND)}</>),
    ] };
  },
  juggle: (k) => {
    const time = 4.8;
    const arm = (s: number, shift: number) => { const X = side(s); return part([X(116), 222], <>{line(`M${X(118)} 222 C${X(92)} 230 ${X(70)} 220 ${X(60)} 200`, LIMB, 18)}{oval(X(58), 194, 15, 15, HAND)}</>, { r: sway(s * -9, s * 11, time, 1.2, shift) }); };
    const coin = (shift: number) => {
      const x: Key[] = [], y: Key[] = [];
      for (let i = 0; i <= 48; i++) {
        const t = i * 0.1;
        const u = (t + shift) % 2.4;
        const v = u % 1.2;
        // Held for a moment, then thrown to the other hand.
        const q = Math.max(0, v - 0.2);
        x.push([t, ((u >= 1.2 ? 1 - q : q) * 284) - 142, true]);
        y.push([t, v < 0.2 ? Math.sin((v / 0.2) * Math.PI) * 8 : -760 * q * (1 - q), true]);
      }
      return part([200, 168], <>{oval(200, 168, 24, 24, '#fff')}{line('M195 180 V157 H202 A7 7 0 0 1 202 171 H195 M189 161 H212 M189 167 H212', '#EA5F00', 3.6)}</>, { x, y });
    };
    return { time, scale: 0.31, x: 262, y: 138.5, front: [
      shadow(200, 370, 90), ...legs(),
      part([200, 340], null, { y: sway(0, -3, time, 2.4), r: sway(-2, 2, time, 2.4) }, [arm(1, 0), arm(-1, 0.5), ...upright(time, { mouth: 'open', eyes: { x: sway(-6, 6, time, 1.6), y: [[0, -5]] } }, k)]),
      coin(0), coin(0.8), coin(1.6),
    ] };
  },
  sit: (k) => {
    const time = 4;
    const leg = (x: number, shift: number) => part([x, 326], <>{line(`M${x} 326 V384`, LIMB, 20)}<Path d={`M${x - 25} 402 C${x - 26} 382 ${x + 17} 378 ${x + 17} 402 Z`} fill={FOOT} /></>, { r: sway(-20, 16, time, 4 / 3, shift) });
    return { time, scale: 0.36, x: 250, y: 130.5, front: [
      part([200, 338], null, { r: sway(-4, 4, time, 4) }, [
        part([114, 240], <>{line('M116 236 C88 254 80 294 88 326', LIMB, 18)}{oval(89, 330, 16, 13, HAND)}</>),
        part([284, 226], <>{line('M284 220 C312 208 328 182 334 156', LIMB, 18)}{oval(335, 150, 15, 15, HAND)}</>, { r: [[0, 0], [0.8, 0], [1, 16], [1.25, -10], [1.5, 16], [1.75, -10], [2, 16], [2.3, 0], [time, 0]] }),
        ...upright(time, { mouth: 'smile', move: { r: sway(3, -3, time, 4) }, eyes: { x: [[0, 0], [2.4, 0], [2.7, -6], [3.5, -6], [3.8, 0], [time, 0]] } }, k),
      ]),
      leg(172, 0), leg(228, 0.5),
    ] };
  },
  peek: (k) => {
    const time = 5;
    const x: Key[] = [[0, 0], [1.85, 0], [2.05, -120], [4.42, -120], [4.58, 0], [time, 0]];
    return { time, scale: 0.4, x: 248, y: 168,
      back: [part([200, 191], null, { x, y: [[0, 0], [1.5, 0], [1.8, 170], [2.1, 170], [2.7, 0], [4.1, 0], [4.4, 170], [4.6, 170], [time, 0]] }, upright(time, { mouth: 'smile', eyes: { x: [[0, 0], [0.3, 0], [0.5, -8], [1, -8], [1.2, 6], [2.7, 6], [3, -8], [3.6, -8], [3.8, 0], [time, 0]] } }, k))],
      front: [part([200, 204], <>{oval(126, 204, 19, 14, GRIP)}{oval(274, 204, 19, 14, GRIP)}{line('M120 206 V212 M130 206 V212 M268 206 V212 M278 206 V212', '#EA7A2E', 3)}</>, { x, o: [[0, 1], [1.62, 1], [1.75, 0], [2.12, 0], [2.22, 1], [4.22, 1], [4.34, 0], [4.62, 0], [4.7, 1], [time, 1]] })],
    };
  },
  dance: (k) => {
    const time = 4;
    const arm = (s: number, shift: number) => { const X = side(s); return part([X(116), 216], <>{line(`M${X(116)} 216 C${X(88)} 202 ${X(74)} 176 ${X(70)} 148`, LIMB, 18)}{oval(X(70), 142, 15, 15, HAND)}</>, { r: sway(s * -26, s * 14, time, 2, shift) }); };
    const note = (x: number, delay: number) => {
      const y: Key[] = [], o: Key[] = [];
      for (const b of [delay - 2, delay, delay + 2]) if (b < time) { y.push([b, 30], [b + 1.99, -46, true]); o.push([b, 0], [b + 0.4, 1], [b + 1.4, 1], [b + 1.99, 0]); }
      return part([x, 110], <>{oval(x - 6, 126, 11, 9, '#fff')}{line(`M${x + 3} 126 V88 C${x + 6} 98 ${x + 20} 98 ${x + 18} 112`, '#fff', 6)}</>, { y: cut(y, time), o: cut(o, time), r: sway(-10, 10, time, 1) });
    };
    return { time, scale: 0.355, x: 251, y: 121.5, front: [
      shadow(200, 370, 92), ...legs({ y: sway(0, -8, time, 2) }, { y: sway(0, -8, time, 2, 0.5) }),
      part([200, 350], null, { r: sway(-6, 6, time, 2), y: sway(0, -4, time, 1) }, [
        arm(1, 0), arm(-1, 0.5), ...upright(time, { mouth: 'open' }, k),
        part([200, 120], <>{line('M112 150 C104 6 296 6 288 150', INK, 13)}<Rect x={92} y={130} width={34} height={58} rx={17} fill={INK} /><Rect x={274} y={130} width={34} height={58} rx={17} fill={INK} /></>),
      ]),
      note(352, 0), note(40, 1),
    ] };
  },
  nap: (k) => {
    const time = 4;
    const z = (delay: number, size: number) => {
      const x: Key[] = [], y: Key[] = [], o: Key[] = [];
      for (const b of [delay - 4, delay, delay + 4]) { y.push([b, 60], [b + 3.9, -50, true]); x.push([b, 20], [b + 3.9, -14, true]); o.push([b, 0], [b + 0.6, 1], [b + 2.8, 1], [b + 3.9, 0]); }
      const a = 11 * size;
      return part([60, 130], line(`M${60 - a} ${130 - a} H${60 + a} L${60 - a} ${130 + a} H${60 + a}`, '#fff', 7), { x: cut(x, time), y: cut(y, time), o: cut(o, time) });
    };
    return { time, scale: 0.4, x: 233, y: 115, front: [
      shadow(200, 342, 150),
      part([330, 320], <>{line('M320 296 H362', LIMB, 20)}{line('M320 324 H368', LIMB, 20)}<Path d="M362 310 C382 308 386 268 360 268 Z" fill={FOOT} /><Path d="M368 338 C390 336 394 296 366 296 Z" fill={FOOT} /></>),
      part([200, 340], null, { sy: sway(1, 1.05, time, 4), sx: sway(1, 0.985, time, 4) }, flat(time, { mouth: 'nap', move: { y: sway(0, -4, time, 4) } }, k)),
      part([176, 316], <>{line('M176 314 C196 330 198 356 194 380', LIMB, 18)}{oval(194, 386, 14, 16, GRIP)}</>, { r: sway(-5, 5, time, 4) }),
      z(0, 1), z(1.33, 1.25), z(2.66, 0.85),
    ] };
  },
};

const layer = { position: 'absolute', left: 0, top: 0, ...{ width: STAGE.width, height: STAGE.height } } as const;
/** One moving piece. Its drawing never changes, so only its position is updated on each frame. */
const Piece = memo(function Piece({ p, clock, scene }: { p: Part; clock: SharedValue<number>; scene: Scene }) {
  const { scale } = scene;
  // The design places every scene on a 402 point wide screen, where this space starts at 228, 118.
  const left = scene.x - 228;
  const top = scene.y - 118;
  const { move, clip } = p;
  const a = useAnimatedStyle(() => {
    if (!move) return {};
    const t = clock.value;
    const v = (k: Key[] | undefined, or: number) => (k ? valueAt(k, t) : or);
    return {
      opacity: v(move.o, 1),
      transform: [{ translateX: v(move.x, 0) * scale }, { translateY: v(move.y, 0) * scale }, { rotate: `${v(move.r, 0)}deg` }, { scaleX: v(move.sx, 1) }, { scaleY: v(move.sy, 1) }],
    };
  });
  const box = clip && { x: left + clip.x * scale, y: top + clip.y * scale };
  const inside = p.kids?.map((kid, i) => <Piece key={i} p={kid} clock={clock} scene={scene} />);
  return (
    <Animated.View style={[layer, { transformOrigin: [left + p.pivot[0] * scale, top + p.pivot[1] * scale, 0] }, a]}>
      {p.art && <Svg width={STAGE.width} height={STAGE.height} viewBox={`${-left / scale} ${-top / scale} ${STAGE.width / scale} ${STAGE.height / scale}`}>{p.art}</Svg>}
      {clip && box ? <View style={{ position: 'absolute', left: box.x, top: box.y, width: clip.w * scale, height: clip.h * scale, borderRadius: clip.r * scale, overflow: 'hidden', backgroundColor: '#FFECDF' }}><View style={[layer, { left: -box.x, top: -box.y }]}>{inside}</View></View> : inside}
    </Animated.View>
  );
});

/** Picks a scene when Home opens, and a different one each time after that. */
let last: Play | undefined;
export const pickPlay = (hour: number): Play => {
  if (hour >= 22 || hour < 5) return 'nap';
  const others = PLAYS.filter((p) => p !== last);
  last = others[Math.floor(Math.random() * others.length)];
  return last;
};

/**
 * The capsule playing on top of a card. Put the card between `back` and `front`,
 * so it can hide behind the edge in one scene and sit on it in the others.
 */
export function useKinPlay({ play, level, count, still, onTap }: { play: Play; level: number; count: number; still?: boolean; onTap: () => void }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const quiet = useReducedMotion() || still;
  const clock = useSharedValue(0);
  const jump = useSharedValue(0);
  const scene = useMemo(() => SCENES[play]({ level, count, id }), [play, level, count, id]);
  const { time } = scene;
  useEffect(() => {
    clock.set(0);
    if (!quiet) clock.set(withRepeat(withTiming(time, { duration: time * 1000, easing: Easing.linear }), -1, false));
    return () => cancelAnimation(clock);
  }, [clock, time, quiet, play]);
  const hop = useAnimatedStyle(() => ({ transform: [{ translateY: -jump.value * 6 }] }));
  const tap = () => {
    bump();
    jump.set(withSequence(withTiming(1, HOP.up), withTiming(0, HOP.down)));
    onTap();
  };
  const draw = (parts?: Part[]) => <Animated.View key={play} style={[layer, hop]}>{parts?.map((p, i) => <Piece key={`${play}${i}`} p={p} clock={clock} scene={scene} />)}</Animated.View>;
  const spot = { position: 'absolute', right: -10, top: -STAGE.above, width: STAGE.width, height: STAGE.height, transform: [{ scale: KIN_SCALE }], transformOrigin: [STAGE.width - 10, STAGE.above, 0] as [number, number, number] } as const;
  return {
    back: <View pointerEvents="none" style={{ height: 0 }}><View style={spot}>{draw(scene.back)}</View></View>,
    front: (
      <View pointerEvents="box-none" style={{ height: 0 }}>
        <View pointerEvents="box-none" style={spot}>
          <View pointerEvents="none" style={layer}>{draw(scene.front)}</View>
          <Pressable onPress={tap} accessibilityRole="image" accessibilityLabel="Your capsule" style={{ position: 'absolute', left: 0, right: 0, top: 0, height: STAGE.above }} />
        </View>
      </View>
    ),
  };
}
