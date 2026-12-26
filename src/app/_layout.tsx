import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Nunito_600SemiBold } from '@expo-google-fonts/nunito/600SemiBold';
import { Nunito_700Bold } from '@expo-google-fonts/nunito/700Bold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { LockScreen } from '@/components/lock-screen';
import { Modal, ThemeFade, Toast } from '@/components/overlays';
import { SheetHost } from '@/components/sheet';
import { refreshReminders } from '@/services/reminders';
import { listenForAnswers } from '@/services/responses';
import { resumeTrips } from '@/services/trips';
import { refreshNow, useStore } from '@/store';
import { useColors } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});
SplashScreen.setOptions({ fade: true, duration: 350 });

export default function Root() {
  const c = useColors();
  // iPhone already has the fonts this design uses.
  const [ready, failed] = useFonts(Platform.OS === 'ios' ? {} : { Inter_400Regular, Inter_500Medium, Nunito_600SemiBold, Nunito_700Bold });
  const show = ready || !!failed;
  useEffect(() => { if (show) SplashScreen.hideAsync().catch(() => {}); }, [show]);
  useEffect(() => { SystemUI.setBackgroundColorAsync(c.page).catch(() => {}); }, [c.page]);
  useEffect(() => {
    if (!show) return;
    useStore.getState().catchUp();
    refreshReminders();
    resumeTrips().catch((e) => console.warn('Trip fares did not start', e));
    const stopListening = listenForAnswers();
    let wait: ReturnType<typeof setTimeout>;
    const later = () => { clearTimeout(wait); wait = setTimeout(refreshReminders, 1500); };
    const stopStore = useStore.subscribe(later);
    const app = AppState.addEventListener('change', (s) => { if (s === 'active') { refreshNow(); later(); } });
    return () => { stopListening(); stopStore(); app.remove(); clearTimeout(wait); };
  }, [show]);
  if (!show) return null;
  const up = { animation: 'slide_from_bottom', gestureDirection: 'vertical' } as const;
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: c.page }}>
      <StatusBar style={c.dark ? 'light' : 'dark'} animated />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.page }, animation: Platform.OS === 'ios' ? 'default' : 'slide_from_right' }}>
        <Stack.Screen name="index" options={{ animation: 'none' }} />
        <Stack.Screen name="onboarding" options={{ animation: 'fade' }} />
        <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
        {['add', 'say', 'scan', 'transfer', 'bill', 'sub/index', 'sub/choose', 'budgets', 'budget/add', 'budget/new', 'payday', 'recap', 'trips-intro', 'passcode', 'wallet/choose', 'wallet/qr', 'goal/new', 'part/new', 'income/new'].map((name) => <Stack.Screen key={name} name={name} options={({ route }) => ((route.params as { swap?: string })?.swap ? { animation: 'fade', animationDuration: 160 } : up)} />)}
      </Stack>
      <SheetHost />
      <Toast />
      <ThemeFade />
      <LockScreen />
      <Modal />
    </GestureHandlerRootView>
  );
}
