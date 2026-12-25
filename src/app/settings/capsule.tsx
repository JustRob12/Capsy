import { router } from 'expo-router';
import { useState } from 'react';
import { NameCapsule } from '@/components/name-capsule';
import { toast } from '@/components/overlays';
import { Button, cheer, Screen } from '@/components/ui';
import { useStore } from '@/store';

export default function Capsule() {
  const [name, setName] = useState(useStore.getState().settings.capsule);
  return <Screen title="Capsule name" footer={<Button label={`Meet ${name.trim() || 'your capsule'}`} disabled={!name.trim()} onPress={() => { useStore.getState().set({ capsule: name.trim() }); cheer(); router.back(); toast(`Say hello to ${name.trim()}`); }} />}><NameCapsule value={name} onChange={setName} /></Screen>;
}
