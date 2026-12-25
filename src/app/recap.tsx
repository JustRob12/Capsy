import { router } from 'expo-router';
import { Share, useWindowDimensions, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DayBars } from '@/components/day-bars';
import { Kin } from '@/components/kin';
import { toast } from '@/components/overlays';
import { Button, cheer, enter, Rolling, Round, s, T, LightStatus } from '@/components/ui';
import { jobKey, mainJob, previousPeriod, summarize } from '@/domain/budget';
import { longDate } from '@/domain/dates';
import { peso } from '@/domain/money';
import { withoutLocking } from '@/services/lock';
import { useData, useNow, useStore, useStreak, useSummary } from '@/store';
import { calm } from '@/motion';
import { alpha, useColors } from '@/theme';

export default function Recap() {
  const c = useColors();
  const inset = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const data = useData();
  const now = useNow();
  const current = useSummary();
  const streak = useStreak();
  const p = previousPeriod(current.period, mainJob(data.settings));
  const sum = summarize(data, now, p);
  const left = Math.round(sum.left);
  const quiet = sum.byDay.reduce((a, b) => (b.spent < a.spent ? b : a));
  const seen = data.settings.recapSeen === p.key;
  const close = () => (router.canGoBack() ? router.back() : router.replace('/home'));
  const finish = () => {
    const st = useStore.getState();
    const { carried } = st.settings;
    const key = jobKey(mainJob(st.settings), current.period.key);
    // The leftover joins this cutoff.
    st.set({ recapSeen: p.key, ...(left > 0 && !seen && { carried: { ...carried, [key]: (carried[key] ?? 0) + left } }) });
    cheer();
    close();
    if (left > 0 && !seen) toast(`${peso(left)} is added to this cutoff`);
  };
  const share = () => withoutLocking(() => Share.share({ message: left >= 0 ? `I made it to payday with ${peso(left)} left.` : 'I finished another cutoff with Capsy.' })).catch(() => {});
  return (
    <View style={{ flex: 1, backgroundColor: c.main, paddingTop: inset.top + 4, paddingBottom: inset.bottom + 14, paddingHorizontal: 20 }}>
      <LightStatus />
      <View style={s.between}><Round icon="close" label="Close" color="#FFFFFF" bg={alpha('#FFFFFF', 0.24)} onPress={close} /><Round icon="share" label="Share" color="#FFFFFF" bg={alpha('#FFFFFF', 0.24)} onPress={share} /></View>
      <View style={{ paddingTop: 26, gap: 8 }}>
        <Animated.View entering={enter(1)}><T t="title" color="#FFFFFF">{left >= 0 ? 'You made it to payday with' : 'You went over your plan by'}</T></Animated.View>
        <View style={s.between}><Animated.View entering={enter(2)}><Rolling value={peso(Math.abs(left))} color="#FFFFFF" fit={width - 160} /></Animated.View><Animated.View entering={calm(ZoomIn.delay(350))} style={{ marginRight: -14, marginVertical: -18 }}><Kin size={128} onColor pose={left >= 0 ? 'happy' : 'low'} level={streak.level} count={streak.count} /></Animated.View></View>
        <Animated.View entering={enter(3)}><T color="#FFFFFF">You spent {peso(sum.spent)} over {p.days} days. Your quietest day was {longDate(quiet.date)}.</T></Animated.View>
      </View>
      <Animated.View entering={enter(4)} style={{ flex: 1, justifyContent: 'center' }}><DayBars white days={sum.byDay} height={Math.min(200, height * 0.24)} /></Animated.View>
      <Animated.View entering={enter(6)} style={{ gap: 4 }}>
        <Button kind="white" label={left > 0 && !seen ? 'Carry it over' : 'Start this cutoff'} onPress={finish} />
      </Animated.View>
    </View>
  );
}
