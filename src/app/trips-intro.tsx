import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import Animated, { SlideInDown } from 'react-native-reanimated';
import { Kin } from '@/components/kin';
import { confirm, toast } from '@/components/overlays';
import { TripMap } from '@/components/trip-map';
import { Button, cheer, enter, Row, s, Screen, T } from '@/components/ui';
import { withoutLocking } from '@/services/lock';
import { startTrips } from '@/services/trips';
import { useStreak } from '@/store';
import { calm } from '@/motion';
import { useColors } from '@/theme';

export default function TripsIntro() {
  const c = useColors();
  const streak = useStreak();
  const [busy, setBusy] = useState(false);
  const start = async () => {
    setBusy(true);
    try {
      const got = await withoutLocking(startTrips);
      if (got === 'always') {
        cheer();
        router.replace('/settings/trips');
        toast('Capsy will ask after your next far trip');
      } else if (await confirm({ type: 'confirm', icon: 'target', title: 'Location is not always on', message: `Trip fares needs ${Platform.OS === 'ios' ? '“Always”' : '“Allow all the time”'} because you usually arrive with Capsy closed. You can choose it in your phone settings, then turn this on again.`, yes: 'Open settings', no: 'Not now' })) Linking.openSettings();
    } catch { toast('Trip fares could not start. Try again.'); }
    setBusy(false);
  };
  return (
    <Screen title="Trip fares" left="close" footer={<><T t="foot" c="slateDeep" center style={{ paddingBottom: 6 }}>{Platform.OS === 'ios' ? 'iPhone will ask for your location next. Trip fares needs the Always setting.' : 'Capsy collects your location in the background, even when closed, to notice when you arrive. Android will ask next. Choose “Allow all the time”.'}</T><Button label="Turn on trip fares" disabled={busy} onPress={start} /><Button label="Not now" kind="quiet" onPress={() => router.back()} /></>}>
      <View>
        <TripMap />
        <Animated.View entering={calm(SlideInDown.delay(1500))} style={[s.row, { marginTop: -38, marginHorizontal: 18, padding: 14, borderRadius: 24, backgroundColor: c.card, boxShadow: '0 8px 24px rgba(26,28,30,0.14)' }]}>
          <View style={[s.center, { width: 44, height: 44, borderRadius: 13, backgroundColor: c.main }]}><Kin size={42} onColor still count={streak.count} level={streak.level} /></View>
          <View style={{ flex: 1 }}><View style={s.between}><T t="subStrong">How much was the fare?</T><T t="foot" c="slateDeep">now</T></View><T t="sub">You went from Makati to Quezon City.</T></View>
        </Animated.View>
      </View>
      <Animated.View entering={enter(2)} style={{ paddingHorizontal: 4, gap: 4 }}><T t="large">Never forget a fare</T><T c="slateDeep">Capsy asks what a trip cost when you arrive.</T></Animated.View>
      <Animated.View entering={enter(3)}>
        <Row icon="bell" title="Asks when you arrive" sub="Once per trip, never while you travel" last />
        <Row icon="car" title="Only when you go far" sub="You choose how far counts" last />
        <Row icon="shield" title="Trips stay on this phone" sub="Delete them any time" last />
      </Animated.View>
    </Screen>
  );
}
