import { Tabs } from 'expo-router/js-tabs';
import { useEffect, useState } from 'react';
import { TabBar } from '@/components/tab-bar';
import { useColors } from '@/theme';

const NAMES = ['home', 'wallets', 'plan', 'insights'];
export default function TabsLayout() {
  const c = useColors();
  // The other tabs are built one at a time while Home is being read, so the first tap on one opens it right away.
  const [built, setBuilt] = useState(1);
  useEffect(() => {
    if (built >= NAMES.length) return;
    const id = setTimeout(() => setBuilt(built + 1), built === 1 ? 1200 : 450);
    return () => clearTimeout(id);
  }, [built]);
  return (
    <Tabs tabBar={(p) => <TabBar state={p.state} emitter={p.emitter} navigateToTab={p.navigateToTab} />} screenOptions={{ headerShown: false, animation: 'shift', sceneStyle: { backgroundColor: c.page } }}>
      {NAMES.map((name, i) => <Tabs.Screen key={name} name={name} options={{ lazy: i >= built }} />)}
    </Tabs>
  );
}
