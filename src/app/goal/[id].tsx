import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Capsules, type Capsule } from '@/components/goal-capsules';
import { Icon } from '@/components/icon';
import { toast } from '@/components/overlays';
import { InputSheet } from '@/components/pickers';
import { Bar, Button, Card, cheer, enter, Press, Rolling, Round, Row, s, Screen, T, LightStatus } from '@/components/ui';
import { goalDates, nextPayday, saved } from '@/domain/budget';
import { daysBetween, inDays, longDate, shortDate } from '@/domain/dates';
import { peso, toNumber } from '@/domain/money';
import { photoUri, pickPhoto } from '@/services/photos';
import { useNow, useStore, useSummary } from '@/store';
import { useColors } from '@/theme';

export default function GoalDetail() {
  const c = useColors();
  const inset = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { goals, entries, wallets, settings } = useStore();
  const now = useNow();
  const sum = useSummary();
  const [extra, setExtra] = useState(false);
  const y = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => { y.set(e.contentOffset.y); });
  const hero = useAnimatedStyle(() => ({ transform: [{ translateY: interpolate(y.value, [-200, 0, 300], [-100, 0, 110], Extrapolation.CLAMP) }, { scale: interpolate(y.value, [-200, 0], [1.7, 1], Extrapolation.CLAMP) }] }));
  const g = goals.find((x) => x.id === id);
  if (!g) return <Screen title="Goal"><T center c="slateDeep">This goal was deleted.</T></Screen>;
  const have = saved(g, entries);
  const dates = goalDates(g, have, now, settings);
  const items: Capsule[] = [
    ...entries.filter((e) => e.goalId === g.id).reverse().map((e): Capsule => ({ date: new Date(e.date), state: 'done' })),
    ...dates.map((date, i): Capsule => ({ date, state: i === 0 ? 'next' : i === dates.length - 1 ? 'last' : 'later' })),
  ];
  const wallet = wallets.find((w) => w.id === g.walletId);
  const next = nextPayday(sum.period);
  const tall = 262 + inset.top;
  const photo = async () => { try { const p = await pickPhoto(); if (p) useStore.getState().updateGoal(id, { photo: p }); } catch { toast('That photo could not be added'); } };
  const put = (v: string) => {
    const amount = Math.min(toNumber(v), g.target - have);
    if (amount <= 0) return;
    const ids = useStore.getState().addEntries([{ kind: 'goal', title: g.name, amount, category: 'savings', walletId: g.walletId, goalId: g.id }]);
    cheer();
    toast(have + amount >= g.target ? `You reached ${g.name}!` : `${peso(amount)} added to ${g.name}`, () => useStore.getState().removeEntries(ids));
  };
  return (
    <View style={{ flex: 1, backgroundColor: c.page }}>
      <LightStatus />
      <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>
        <View style={{ height: tall }}>
          <Animated.View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }, hero]}>
            {g.photo ? <Image source={{ uri: photoUri(g.photo) }} style={{ flex: 1 }} contentFit="cover" transition={300} /> : (
              <LinearGradient colors={[c.dark ? c.main : c.deep, c.main]} style={{ flex: 1 }}><View style={{ position: 'absolute', right: -14, bottom: 6, opacity: 0.22 }}><Icon name={g.icon} size={190} color="#FFFFFF" /></View></LinearGradient>
            )}
            {g.photo && <LinearGradient colors={['rgba(0,0,0,0.35)', 'rgba(0,0,0,0.05)', 'rgba(0,0,0,0.72)']} locations={[0, 0.4, 1]} style={StyleSheet.absoluteFill} />}
          </Animated.View>
          <Animated.View entering={enter(1)} style={{ position: 'absolute', left: 20, right: 20, bottom: 18 }}><T t="headline" color="#FFFFFF" numberOfLines={1}>{g.name}</T><Rolling value={peso(have)} color="#FFFFFF" fit={330} /><T t="subStrong" color="#FFFFFF">of {peso(g.target)}{dates.length ? `, ready by ${shortDate(dates[dates.length - 1])}` : ', goal reached'}</T></Animated.View>
        </View>
        <View style={{ padding: 16, gap: 16, backgroundColor: c.page }}>
          <Card i={2} pad={14}>{items.length <= 44 ? <Capsules items={items} perRow={items.length <= 18 ? 8 : 11} height={items.length <= 18 ? 78 : 66} /> : <Bar value={have / g.target} height={24} color={c.main} bg={c.tint} />}</Card>
          <Card i={3} pad={4} style={{ paddingHorizontal: 16 }}>
            <Row icon="repeat" title="Each payday" sub={`From ${wallet?.name ?? 'no wallet'}`} right={peso(g.each)} last={!dates.length} />
            {dates.length > 0 && <Row icon="clock" title="Next deposit" sub={longDate(next)} right={inDays(daysBetween(now, next))} last />}
          </Card>
        </View>
      </Animated.ScrollView>
      <View style={[s.between, { position: 'absolute', left: 16, right: 16, top: inset.top + 4, gap: 8 }]}>
        <Round icon="left" label="Back" bg="#FFFFFF" color="#232526" onPress={() => (router.canGoBack() ? router.back() : router.replace('/plan'))} />
        <View style={{ flex: 1 }} />
        {!g.photo && <Press onPress={photo} style={[s.row, { gap: 8, height: 44, borderRadius: 22, paddingHorizontal: 16, backgroundColor: '#FFFFFF' }]}><Icon name="camera" size={17} color={c.main} /><T t="subStrong" color={c.dark ? '#232526' : c.deep}>Add a photo</T></Press>}
        <Round icon="pencil" label="Edit goal" bg="#FFFFFF" color="#232526" onPress={() => router.push({ pathname: '/goal/new', params: { id } })} />
      </View>
      {have < g.target && <Animated.View entering={enter(4)} style={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: inset.bottom + 14 }}><Button label="Add extra money" onPress={() => setExtra(true)} /></Animated.View>}
      <InputSheet open={extra} onClose={() => setExtra(false)} money title="How much extra?" sub={`It comes out of ${wallet?.name ?? 'your wallet'} and today's safe amount.`} value="" placeholder="0" action="Add to goal" onSave={put} />
    </View>
  );
}
