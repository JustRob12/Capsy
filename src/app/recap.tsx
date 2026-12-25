import { router } from 'expo-router';
import { Share, useWindowDimensions, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DayBars } from '@/components/day-bars';
import { Kin } from '@/components/kin';
import { toast } from '@/components/overlays';
import { Button, cheer, enter, Press, Rolling, Round, s, T, LightStatus } from '@/components/ui';
import { previousPeriod, saved, summarize } from '@/domain/budget';
import { longDate } from '@/domain/dates';
import { peso } from '@/domain/money';
import { withoutLocking } from '@/services/lock';
import { useData, useNow, useStore, useSummary } from '@/store';
import { alpha, useColors } from '@/theme';

export default function Recap() {
  const c = useColors();
  const inset = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const data = useData();
  const now = useNow();
  const current = useSummary();
  const p = previousPeriod(current.period, data.settings);
  const sum = summarize(data, now, p);
  const left = Math.round(sum.left);
  const quiet = sum.byDay.reduce((a, b) => (b.spent < a.spent ? b : a));
  const goal = data.goals.find((g) => saved(g, data.entries) < g.target);
  const seen = data.settings.recapSeen === p.key;
  const close = () => (router.canGoBack() ? router.back() : router.replace('/home'));
  const finish = (toGoal: boolean) => {
    const st = useStore.getState();
    const { carried } = st.settings;
    // The leftover joins this cutoff. If it goes to a goal, the deposit takes it out again.
    st.set({ recapSeen: p.key, ...(left > 0 && !seen && { carried: { ...carried, [current.period.key]: (carried[current.period.key] ?? 0) + left } }) });
    if (toGoal && goal && !seen) st.addEntries([{ kind: 'goal', title: goal.name, amount: Math.min(left, goal.target - saved(goal, data.entries)), category: 'savings', walletId: goal.walletId, goalId: goal.id }]);
    cheer();
    close();
    if (left > 0 && !seen) toast(toGoal && goal ? `${peso(left)} went to ${goal.name}` : `${peso(left)} is added to this cutoff`);
  };
  const share = () => withoutLocking(() => Share.share({ message: left >= 0 ? `I made it to payday with ${peso(left)} left.` : 'I finished another cutoff with Capsy.' })).catch(() => {});
  return (
    <View style={{ flex: 1, backgroundColor: c.main, paddingTop: inset.top + 4, paddingBottom: inset.bottom + 14, paddingHorizontal: 20 }}>
      <LightStatus />
      <View style={s.between}><Round icon="close" label="Close" color="#FFFFFF" bg={alpha('#FFFFFF', 0.24)} onPress={close} /><Round icon="share" label="Share" color="#FFFFFF" bg={alpha('#FFFFFF', 0.24)} onPress={share} /></View>
      <View style={{ paddingTop: 26, gap: 8 }}>
        <Animated.View entering={enter(1)}><T t="title" color="#FFFFFF">{left >= 0 ? 'You made it to payday with' : 'You went over your plan by'}</T></Animated.View>
        <View style={s.between}><Animated.View entering={enter(2)}><Rolling value={peso(Math.abs(left))} color="#FFFFFF" fit={width - 160} /></Animated.View><Animated.View entering={ZoomIn.delay(350).springify().damping(10)} style={{ marginRight: -14, marginVertical: -18 }}><Kin size={128} onColor pose={left >= 0 ? 'happy' : 'low'} level={Math.max(0.08, left / Math.max(1, sum.income - sum.bills - sum.goals))} day={current.period.start.getDate()} /></Animated.View></View>
        <Animated.View entering={enter(3)}><T color="#FFFFFF">You spent {peso(sum.spent)} over {p.days} days. Your quietest day was {longDate(quiet.date)}.</T></Animated.View>
      </View>
      <Animated.View entering={enter(4)} style={{ flex: 1, justifyContent: 'center' }}><DayBars white days={sum.byDay} height={Math.min(200, height * 0.24)} /></Animated.View>
      <Animated.View entering={enter(6)} style={{ gap: 4 }}>
        {left > 0 && goal && !seen ? <><Button kind="white" label={`Add it to ${goal.name}`} onPress={() => finish(true)} /><Press onPress={() => finish(false)} style={[s.center, { height: 50 }]}><T t="headline" color="#FFFFFF">Carry it over</T></Press></> : <Button kind="white" label={left > 0 && !seen ? 'Carry it over' : 'Start this cutoff'} onPress={() => finish(false)} />}
      </Animated.View>
    </View>
  );
}
