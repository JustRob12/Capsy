import { router } from 'expo-router';
import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, Extrapolation, interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { Chip, Empty, enter, layout, Press, Rolling, Round, s, Screen, T, tap } from '@/components/ui';
import { Icon } from '@/components/icon';
import { WalletBar, WalletCard, WalletSquare } from '@/components/wallet-card';
import { balance, totals } from '@/domain/budget';
import { dayInMonth, shortDate, startOfDay } from '@/domain/dates';
import { peso } from '@/domain/money';
import type { Settings, Wallet, WalletType } from '@/domain/types';
import { useMoney, useNow, useStore } from '@/store';
import { useColors } from '@/theme';

function Slide({ i, x, step, width, children }: { i: number; x: SharedValue<number>; step: number; width: number; children: React.ReactNode }) {
  const a = useAnimatedStyle(() => {
    const d = Math.abs(x.value / step - i);
    return { transform: [{ scale: interpolate(d, [0, 1], [1, 0.93], Extrapolation.CLAMP) }], opacity: interpolate(d, [0, 1, 2], [1, 0.92, 0.7], Extrapolation.CLAMP) };
  });
  return <Animated.View style={[{ width }, a]}>{children}</Animated.View>;
}
function Dot({ i, x, step }: { i: number; x: SharedValue<number>; step: number }) {
  const c = useColors();
  const a = useAnimatedStyle(() => {
    const on = Math.max(0, 1 - Math.abs(x.value / step - i));
    return { width: 6 + on * 14, opacity: 0.35 + on * 0.65 };
  });
  return <Animated.View style={[{ height: 6, borderRadius: 3, backgroundColor: c.main }, a]} />;
}

function ViewSwitch({ value, onChange }: { value: Settings['walletView']; onChange: (v: Settings['walletView']) => void }) {
  const c = useColors();
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', height: 36, borderRadius: 18, padding: 3, backgroundColor: c.line }}>
      {(['grid', 'list'] as const).map((v) => (
        <Press key={v} silent scale={0.92} hitSlop={4} accessibilityLabel={v === 'grid' ? 'Show as grid' : 'Show as list'} accessibilityState={{ selected: v === value }} onPress={() => { if (v !== value) { tap(); onChange(v); } }} style={[s.center, { width: 38, height: 30, borderRadius: 15, backgroundColor: v === value ? c.selected : 'transparent' }]}>
          <Icon name={v} size={15} color={v === value ? c.main : c.slateDeep} />
        </Press>
      ))}
    </View>
  );
}

export default function Wallets() {
  const c = useColors();
  const { width } = useWindowDimensions();
  const { wallets, entries, set } = useStore();
  const view = useStore((x) => x.settings.walletView);
  const { hidden, money, toggle } = useMoney();
  const now = useNow();
  const [type, setType] = useState<WalletType | 'All'>('All');
  const x = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => { x.set(e.contentOffset.x); });
  const card = Math.min(width - 72, 340);
  const step = card + 12;
  const shown = type === 'All' ? wallets : wallets.filter((w) => w.type === type);
  const t = totals(shown, entries);
  const open = (w: Wallet) => router.push(`/wallet/${w.id}`);
  const sub = (w: Wallet, short?: boolean) => {
    if (w.provider === 'Cash') return 'On hand';
    let due = '';
    if (w.credit && w.dueDay) {
      let d = dayInMonth(now.getFullYear(), now.getMonth(), w.dueDay);
      if (d < startOfDay(now)) d = dayInMonth(now.getFullYear(), now.getMonth() + 1, w.dueDay);
      if (short) return `Due ${shortDate(d)}`;
      due = `, due ${shortDate(d)}`;
    }
    if (w.name === w.provider && !w.last4) return `${w.type}${due}`;
    return `${w.provider}${w.last4 ? ` •••• ${w.last4}` : ''}${due}`;
  };
  return (
    <Screen tab title="Wallets" right={<><Round icon={hidden ? 'eyeOff' : 'eye'} label={hidden ? 'Show amounts' : 'Hide amounts'} onPress={toggle} /><Round icon="swap" label="Transfer between wallets" onPress={() => router.push('/transfer')} /></>}>
      <Animated.View entering={enter(0)} style={{ paddingHorizontal: 4 }}>
        <T t="subStrong" c="slateDeep">{type === 'All' ? (t.owed ? 'Yours after debt' : 'Across your wallets') : type === 'Personal' ? 'In personal wallets' : `In your ${type.toLowerCase()}s`}</T>
        <Rolling value={peso(t.net)} hidden={hidden} fit={width - 50} />
        <T t="sub" c="slateDeep">{type !== 'All' ? `${shown.length} of your ${wallets.length} wallets` : t.owed ? `${money(t.owned)} across wallets, ${money(t.owed)} owed` : `${wallets.length} ${wallets.length === 1 ? 'wallet' : 'wallets'}`}</T>
      </Animated.View>
      <Animated.ScrollView entering={enter(1)} horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16, flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
        {(['All', 'Bank', 'E-bank', 'Personal'] as const).map((k) => <Chip key={k} label={k} on={type === k} onPress={() => setType(k)} />)}
      </Animated.ScrollView>
      {!wallets.length ? (
        <Empty icon="card" title="Where is your money?" text="Add your bank, GCash, Maya or the cash in your pocket." action="Add a wallet" onAction={() => router.push('/wallet/choose')} />
      ) : type === 'All' ? (
        <>
          <Animated.View entering={enter(2)} style={{ marginHorizontal: -16 }}>
            <Animated.ScrollView horizontal onScroll={onScroll} scrollEventThrottle={16} decelerationRate="fast" snapToInterval={step} showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingLeft: 16, paddingRight: Math.max(16, width - card - 16), gap: 12, paddingBottom: 26 }}>
              {wallets.map((w, i) => <Slide key={w.id} i={i} x={x} step={step} width={card}><Press scale={0.97} onPress={() => open(w)}><WalletCard wallet={w} balance={balance(w, entries)} hidden={hidden} height={184} onQr={() => router.push({ pathname: '/wallet/qr', params: { id: w.id } })} /></Press></Slide>)}
            </Animated.ScrollView>
            <View style={{ flexDirection: 'row', gap: 6, justifyContent: 'center', marginTop: -8 }}>{wallets.map((w, i) => <Dot key={w.id} i={i} x={x} step={step} />)}</View>
          </Animated.View>
          <Animated.View entering={enter(3)} style={{ gap: 8 }}>
            <View style={s.section}><T t="title">Your wallets</T><View style={[s.row, { gap: 14 }]}><ViewSwitch value={view} onChange={(walletView) => set({ walletView })} /><Press onPress={() => router.push('/wallet/choose')} hitSlop={10} style={[s.row, { gap: 5 }]}><Icon name="plus" size={16} color={c.deep} /><T t="subStrong" c="deep">Add</T></Press></View></View>
            <Animated.View key={view} entering={FadeIn.duration(220)} style={view === 'grid' ? { flexDirection: 'row', flexWrap: 'wrap', gap: 10 } : { gap: 8 }}>
              {wallets.map((w) => {
                const p = { wallet: w, sub: sub(w, view === 'grid'), amount: money(balance(w, entries)), onPress: () => open(w) };
                return view === 'grid' ? <View key={w.id} style={{ width: (width - 42) / 2 }}><WalletSquare {...p} onQr={() => router.push({ pathname: '/wallet/qr', params: { id: w.id } })} /></View> : <WalletBar key={w.id} {...p} />;
              })}
            </Animated.View>
          </Animated.View>
        </>
      ) : shown.length ? (
        shown.map((w, i) => <Animated.View key={w.id} entering={enter(i)} layout={layout}><Press scale={0.98} onPress={() => open(w)}><WalletCard wallet={w} balance={balance(w, entries)} hidden={hidden} onQr={() => router.push({ pathname: '/wallet/qr', params: { id: w.id } })} /></Press></Animated.View>)
      ) : (
        <Empty key={type} icon={type === 'Bank' ? 'bank' : type === 'E-bank' ? 'phone' : 'peso'} title={`No ${type.toLowerCase()} wallets yet`} text="Add one to see its balance here." action="Add a wallet" onAction={() => router.push({ pathname: '/wallet/choose', params: { type } })} />
      )}
    </Screen>
  );
}
