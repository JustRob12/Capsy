import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { Amount } from '@/components/amount';
import { Icon } from '@/components/icon';
import { Keypad } from '@/components/keypad';
import { confirm, toast } from '@/components/overlays';
import { WalletSheet } from '@/components/pickers';
import { Button, buzz, cheer, Empty, enter, layout, Press, ProviderTile, Rolling, s, Screen, Segmented, T } from '@/components/ui';
import { SPRING } from '@/motion';
import { Glow } from '@/components/wallet-card';
import { balance } from '@/domain/budget';
import { peso, toNumber, typeKey } from '@/domain/money';
import { walletLabel, type Wallet } from '@/domain/types';
import { useStore } from '@/store';
import { onColor, useColors } from '@/theme';

function Side({ wallet, label, after, onPress }: { wallet: Wallet; label: string; after: number; onPress: () => void }) {
  const fg = onColor(wallet.color);
  return (
    <Animated.View key={wallet.id} layout={layout}>
      <Press scale={0.98} onPress={onPress} accessibilityLabel={`${label} ${walletLabel(wallet)}`} style={{ height: 80, borderRadius: 22, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Glow color={wallet.color} radius={22} strength={0.4} />
        <ProviderTile provider={wallet.provider} logo={wallet.logo} light />
        <View style={{ flex: 1 }}><T t="foot" color={fg}>{label}</T><T t="headline" color={fg} numberOfLines={1}>{walletLabel(wallet)}</T></View>
        <View style={{ alignItems: 'flex-end' }}><T t="foot" color={fg}>After</T><Rolling t="amount" value={peso(after)} color={fg} /></View>
      </Press>
    </Animated.View>
  );
}

export default function Transfer() {
  const c = useColors();
  const p = useLocalSearchParams<{ from?: string; to?: string; amount?: string }>();
  const { wallets, entries, settings } = useStore();
  const [typed, setTyped] = useState(p.amount ?? '');
  const [fromId, setFrom] = useState(p.from ?? wallets.find((w) => w.id !== p.to && !w.credit)?.id);
  const [toId, setTo] = useState(p.to ?? wallets.find((w) => w.id !== fromId)?.id);
  const [pick, setPick] = useState<'from' | 'to'>();
  const turn = useSharedValue(0);
  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }] }));
  const from = wallets.find((w) => w.id === fromId);
  const to = wallets.find((w) => w.id === toId);
  const amount = toNumber(typed);
  const tabs = <Segmented items={[{ value: 'expense', label: 'Expense' }, { value: 'income', label: 'Income' }, { value: 'transfer', label: 'Transfer' }]} value="transfer" onChange={(kind) => router.replace({ pathname: '/add', params: { kind, amount: typed, swap: '1' } })} />;
  if (!from || !to)
    return <Screen title="New entry" left="close">{tabs}<Empty icon="swap" title="Add another wallet" text="You need two wallets to move money between them." action="Add a wallet" onAction={() => router.replace('/wallet/choose')} /></Screen>;
  const swap = () => { turn.set(withSpring(turn.value + 180, SPRING)); setFrom(to.id); setTo(from.id); };
  const have = balance(from, entries);
  const save = async () => {
    if (!amount) return buzz();
    const yes = await confirm({ type: 'confirm', icon: 'swap', title: `Move ${peso(amount)}?`, message: `From ${walletLabel(from)} to ${walletLabel(to)}. This only updates Capsy, so make the real transfer in your bank app.`, yes: `Move ${peso(amount)}`, no: 'Not yet' });
    if (!yes) return;
    const ids = useStore.getState().addEntries([{ kind: 'transfer', title: 'Transfer', amount, category: 'other', walletId: from.id, toWalletId: to.id }]);
    cheer();
    toast(`${peso(amount)} moved to ${walletLabel(to)}`, () => useStore.getState().removeEntries(ids));
    if (router.canGoBack()) router.back();
    else router.replace('/wallets');
  };
  return (
    <Screen title="New entry" left="close" scroll={false} footer={<Button label={amount ? `Move ${peso(amount)}` : 'Type an amount'} disabled={!amount} onPress={save} />}>
      {tabs}
      <Animated.View entering={enter(0)} style={{ gap: 6 }}>
        <Side wallet={from} label="From" after={have - amount} onPress={() => setPick('from')} />
        <Side wallet={to} label="To" after={balance(to, entries) + amount} onPress={() => setPick('to')} />
        <View pointerEvents="box-none" style={[{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }, s.center]}>
          <Press scale={0.85} onPress={swap} accessibilityLabel="Swap the wallets"><Animated.View style={[s.center, { width: 48, height: 48, borderRadius: 24, backgroundColor: c.card }, spin]}><Icon name="swap" size={20} color={c.main} /></Animated.View></Press>
        </View>
      </Animated.View>
      <Animated.View entering={enter(1)}><Amount typed={typed} small hint={!from.credit && amount > have ? `${walletLabel(from)} has only ${peso(have)}.` : settings.jobs.length ? 'Moving money does not change what is safe to spend.' : 'Moving money does not change your total.'} /></Animated.View>
      <View style={{ flex: 1 }} />
      <Animated.View entering={enter(2)}><Keypad onKey={(k) => setTyped(typeKey(typed, k))} /></Animated.View>
      <WalletSheet open={!!pick} onClose={() => setPick(undefined)} title={pick === 'from' ? 'Move from' : 'Move to'} value={pick === 'from' ? fromId : toId} hide={pick === 'from' ? toId : fromId} onPick={pick === 'from' ? setFrom : setTo} />
    </Screen>
  );
}
