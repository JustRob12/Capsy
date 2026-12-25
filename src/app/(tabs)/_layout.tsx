import { Tabs } from 'expo-router/js-tabs';
import { TabBar } from '@/components/tab-bar';
import { useColors } from '@/theme';

export default function TabsLayout() {
  const c = useColors();
  return (
    <Tabs tabBar={(p) => <TabBar state={p.state} emitter={p.emitter} navigateToTab={p.navigateToTab} />} screenOptions={{ headerShown: false, animation: 'shift', sceneStyle: { backgroundColor: c.page } }}>
      <Tabs.Screen name="home" />
      <Tabs.Screen name="wallets" />
      <Tabs.Screen name="plan" />
      <Tabs.Screen name="insights" />
    </Tabs>
  );
}
