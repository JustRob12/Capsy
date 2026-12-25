import { router } from 'expo-router';
import { useState } from 'react';
import { toast } from '@/components/overlays';
import { Button, Card, Field, Screen, T } from '@/components/ui';
import { useStore } from '@/store';

export default function Profile() {
  const st = useStore((x) => x.settings);
  const [name, setName] = useState(st.name);
  return (
    <Screen title="Your name" footer={<Button label="Save" disabled={!name.trim()} onPress={() => { useStore.getState().set({ name: name.trim() }); router.back(); toast('Name saved'); }} />}>
      <Card i={0} pad={2} style={{ paddingHorizontal: 16 }}><Field label="Name" value={name} onChangeText={setName} maxLength={24} autoFocus autoCapitalize="words" last /></Card>
      <T t="foot" c="slateDeep" style={{ paddingHorizontal: 4 }}>Your name stays on this phone.</T>
    </Screen>
  );
}
