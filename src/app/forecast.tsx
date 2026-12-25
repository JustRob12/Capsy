import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { BillTile } from '@/components/bill-tile';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { FadeIn, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import Svg, { Path } from 'react-native-svg';
import { Card, Empty, Row, Screen, Section, T, tap, useWidth } from '@/components/ui';
import { SPRING } from '@/motion';
import { forecast } from '@/domain/budget';
import { longDate, shortDate } from '@/domain/dates';
import { peso } from '@/domain/money';
import { useData, useNow } from '@/store';
import { useColors } from '@/theme';

const Line = Animated.createAnimatedComponent(Path);
const TALL = 190;

function Chart({ points, lowest }: { points: { date: Date; money: number }[]; lowest: number }) {
  const c = useColors();
  const [w, onLayout] = useWidth();
  const [at, setAt] = useState<number>();
  const i = at ?? lowest;
  const values = points.map((p) => p.money);
  const low = Math.min(...values, 0 < Math.min(...values) ? Math.min(...values) * 0.35 : 0);
  const span = Math.max(1, Math.max(...values) - low);
  const x = (k: number) => 4 + (k / (points.length - 1)) * (w - 8);
  const y = (n: number) => 10 + (1 - (n - low) / span) * (TALL - 20);
  const path = values.map((n, k) => `${k ? 'L' : 'M'}${x(k).toFixed(1)} ${y(n).toFixed(1)}`).join(' ');
  const length = values.reduce((n, v, k) => (k ? n + Math.hypot(x(k) - x(k - 1), y(v) - y(values[k - 1])) : 0), 0) + 1;
  const draw = useSharedValue(1);
  useEffect(() => { if (w) draw.set(withDelay(200, withTiming(0, { duration: 1100 }))); }, [w, draw]);
  const props = useAnimatedProps(() => ({ strokeDashoffset: draw.value * length }));
  const px = w ? x(i) : 0;
  const py = w ? y(values[i]) : 0;
  const dot = useAnimatedStyle(() => ({ transform: [{ translateX: withSpring(px - 8, SPRING) }, { translateY: withSpring(py - 8, SPRING) }] }));
  const tip = useAnimatedStyle(() => ({ transform: [{ translateX: withSpring(Math.max(0, Math.min(w - 180, px - 90)), SPRING) }, { translateY: withSpring(py > TALL - 44 ? py - 36 : py + 16, SPRING) }] }));
  const choose = (gx: number) => { const n = Math.max(0, Math.min(points.length - 1, Math.round(((gx - 4) / (w - 8)) * (points.length - 1)))); if (n !== at) { setAt(n); tap(); } };
  const pan = Gesture.Pan().minDistance(0).activeOffsetX([-6, 6]).failOffsetY([-14, 14]).onUpdate((e) => scheduleOnRN(choose, e.x));
  const touch = Gesture.Tap().onEnd((e) => scheduleOnRN(choose, e.x));
  return (
    <View style={{ gap: 8 }}>
      <GestureDetector gesture={Gesture.Race(pan, touch)}>
        <View onLayout={onLayout} style={{ height: TALL }} accessible accessibilityLabel={`Lowest ${peso(values[lowest])} on ${longDate(points[lowest].date)}`}>
          {w > 0 && (
            <>
              <Animated.View entering={FadeIn.delay(700).duration(500)} style={{ position: 'absolute' }}><Svg width={w} height={TALL}><Path d={`${path} L${x(points.length - 1)} ${TALL} L${x(0)} ${TALL} Z`} fill={c.tint} /></Svg></Animated.View>
              <Svg width={w} height={TALL} style={{ position: 'absolute' }}><Line d={path} fill="none" stroke={c.main} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={[length, length]} animatedProps={props} /></Svg>
              <Animated.View entering={FadeIn.delay(1000)} style={[{ position: 'absolute', width: 16, height: 16, borderRadius: 8, borderWidth: 3, borderColor: c.main, backgroundColor: c.card }, dot]} />
              <Animated.View entering={FadeIn.delay(1000)} style={[{ position: 'absolute', width: 180 }, tip]}><T t="footStrong" center allowFontScaling={false}>{at === undefined || at === lowest ? 'Lowest ' : ''}{peso(values[i])}, {shortDate(points[i].date)}</T></Animated.View>
            </>
          )}
        </View>
      </GestureDetector>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>{[0, 10, 20, 30].map((k) => <T key={k} t="foot" c="slateDeep">{shortDate(points[k].date)}</T>)}</View>
    </View>
  );
}

export default function Forecast() {
  const data = useData();
  const now = useNow();
  const { points, events, lowest } = forecast(data, now);
  const floor = Math.floor(lowest.money / 1000) * 1000;
  if (!data.wallets.length) return <Screen title="Next 30 days"><Empty icon="chart" title="Add a wallet first" text="Capsy needs your balances to look ahead." /></Screen>;
  return (
    <Screen title="Next 30 days">
      <Card i={0} style={{ gap: 14 }}>
        <View style={{ gap: 2 }}><T t="title">{lowest.money < 0 ? `You run short by ${shortDate(points.find((p) => p.money < 0)!.date)}` : floor > 0 ? `You stay above ${peso(floor)}` : `You get down to ${peso(lowest.money)}`}</T><T t="sub" c="slateDeep">Bank, e-wallet and cash, minus planned bills</T></View>
        <Chart points={points} lowest={points.indexOf(lowest)} />
      </Card>
      <Section i={1} title="What moves it">
        <Card pad={4} style={{ paddingHorizontal: 16 }}>{events.length ? events.map((e, i) => <Row key={i} icon={e.icon} tile={e.bill && <BillTile bill={e.bill} />} title={e.title} sub={longDate(e.date)} right={peso(e.amount, { sign: true })} last={i === events.length - 1} />) : <Row icon="calendar" title="Nothing planned" sub="Add bills and paydays to see them here" last />}</Card>
      </Section>
      <T t="foot" c="slateDeep" center>Everyday spending is not counted here.</T>
    </Screen>
  );
}
