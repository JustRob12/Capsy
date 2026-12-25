import { router } from 'expo-router';
import { useState } from 'react';
import { toast } from '@/components/overlays';
import { PaydayPicker, type Pay } from '@/components/payday-picker';
import { WalletSheet } from '@/components/pickers';
import { Button, Card, Row, Screen } from '@/components/ui';
import { periodFor } from '@/domain/budget';
import { useStore } from '@/store';

export default function Paydays() {
  const { settings: st, wallets } = useStore();
  const [pay, setPay] = useState<Pay>({ schedule: st.schedule, payDays: st.payDays, fridayBefore: st.fridayBefore, takeHome: st.takeHome });
  const [walletId, setWallet] = useState(st.payWalletId);
  const [pick, setPick] = useState(false);
  const save = () => {
    const now = periodFor(new Date(), pay);
    const old = periodFor(new Date(), st);
    // New dates start from the next payday, so pay for this cutoff is not added a second time.
    useStore.getState().set({
      ...pay,
      payWalletId: walletId,
      ...(now.key !== old.key && { startedAt: new Date().toISOString(), paydaysDone: [...st.paydaysDone, now.key] }),
    });
    router.back();
    toast('Paydays saved');
  };
  return (
    <Screen title="Paydays" footer={<Button label="Save paydays" disabled={!pay.takeHome} onPress={save} />}>
      <PaydayPicker value={pay} onChange={setPay} />
      <Card pad={2} style={{ paddingHorizontal: 16 }}><Row icon="card" title="Pay goes to" sub={wallets.find((w) => w.id === walletId)?.name ?? 'Choose a wallet'} chevron last onPress={() => setPick(true)} /></Card>
      <WalletSheet open={pick} onClose={() => setPick(false)} value={walletId} onPick={setWallet} title="Where does your pay go?" />
    </Screen>
  );
}
