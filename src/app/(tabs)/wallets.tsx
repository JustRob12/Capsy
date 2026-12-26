import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, Extrapolation, interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { Chip, Empty, Press, Rolling, Round, s, Screen, T, tap } from '@/components/ui';
import { Icon } from '@/components/icon';
import { CardKin, KIN_ROOM, WalletBar, WalletCard, WalletSquare } from '@/components/wallet-card';
import { totalNote, totals } from '@/domain/budget';
import { dayInMonth, shortDate, startOfDay } from '@/domain/dates';
import { peso } from '@/domain/money';
import type { Settings, Wallet, WalletType } from '@/domain/types';
import { useBalances, useMoney, useNow, useStore } from '@/store';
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
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', height: 34, borderRadius: 17, padding: 3, backgroundColor: c.line }}>
      {(['grid', 'list'] as const).map((v) => (
        <Press key={v} silent scale={0.92} hitSlop={4} accessibilityLabel={v === 'grid' ? 'Show as grid' : 'Show as list'} accessibilityState={{ selected: v === value }} onPress={() => { if (v !== value) { tap(); onChange(v); } }} style={[s.center, { width: 36, height: 28, borderRadius: 14, backgroundColor: v === value ? c.selected : 'transparent' }]}>
          <Icon name={v} size={15} color={v === value ? c.main : c.slateDeep} />
        </Press>
      ))}
    </View>
  );
}

const TYPES = ['All', 'Bank', 'E-bank', 'Personal'] as const;
const openWallet = (id: string) => router.push(`/wallet/${id}`);
export default function Wallets() {
  const c = useColors();
  const { width } = useWindowDimensions();
  const wallets = useStore((x) => x.wallets);
  const view = useStore((x) => x.settings.walletView);
  const have = useBalances();
  const { hidden, money, toggle } = useMoney();
  const now = useNow();
  const [type, setType] = useState<WalletType | 'All'>('All');
  const x = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => { x.set(e.contentOffset.x); });
  const card = Math.min(width - 102, 320);
  const step = card + 10;
  const kinds = TYPES.filter((k) => k === 'All' || wallets.some((w) => w.type === k));
  const on = kinds.includes(type) ? type : 'All';
  const shown = on === 'All' ? wallets : wallets.filter((w) => w.type === on);
  const all = useStore((s) => s.entries);
  const t = useMemo(() => totals(wallets, all), [wallets, all]);
  const sub = (w: Wallet, short?: boolean) => {
    const name = w.sub || (w.credit ? 'Credit card' : '');
    if (short) return name;
    let due = '';
    if (w.credit && w.dueDay) {
      let d = dayInMonth(now.getFullYear(), now.getMonth(), w.dueDay);
      if (d < startOfDay(now)) d = dayInMonth(now.getFullYear(), now.getMonth() + 1, w.dueDay);
      due = `, due ${shortDate(d)}`;
    }
    return `${name}${w.last4 ? ` •••• ${w.last4}` : ''}${due}`.trim();
  };
  const cell = (width - 32 - 20) / 3;
  const add = () => router.push('/wallet/choose');
  return (
    <Screen tab title="Wallets" gap={14} right={<><Round icon={hidden ? 'eyeOff' : 'eye'} label={hidden ? 'Show amounts' : 'Hide amounts'} onPress={toggle} /><Round icon="swap" label="Transfer between wallets" onPress={() => router.push('/transfer')} /></>}>
      <View>
        <View style={{ paddingLeft: 4, minHeight: KIN_ROOM, paddingBottom: 12, justifyContent: 'flex-end', gap: 1 }}>
          <T t="sub" c="slateDeep">Total in your wallets</T>
          <Rolling t="large" value={peso(t.net)} hidden={hidden} fit={width - 200} />
          <T t="foot" c="slateDeep" numberOfLines={1} style={{ maxWidth: width - 190 }}>{hidden ? 'Amounts are hidden' : totalNote(t, wallets.length, money)}</T>
        </View>
        <CardKin pose="coin" hidden={hidden} />
        {!wallets.length ? (
          <Empty icon="card" title="Where is your money?" text="Add your bank, GCash, Maya or the cash in your pocket." action="Add a wallet" onAction={add} />
        ) : (
          <View style={{ marginHorizontal: -16 }}>
            <Animated.ScrollView horizontal onScroll={onScroll} scrollEventThrottle={16} decelerationRate="fast" snapToInterval={step} showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingLeft: 16, paddingRight: Math.max(16, width - card - 16), gap: 10 }}>
              {wallets.map((w, i) => <Slide key={w.id} i={i} x={x} step={step} width={card}><Press scale={0.97} onPress={() => openWallet(w.id)}><WalletCard wallet={w} balance={have.get(w.id) ?? 0} hidden={hidden} height={118} onQr={() => router.push({ pathname: '/wallet/qr', params: { id: w.id } })} /></Press></Slide>)}
            </Animated.ScrollView>
            {wallets.length > 1 && <View style={{ flexDirection: 'row', gap: 6, justifyContent: 'center', marginTop: 12 }}>{wallets.map((w, i) => <Dot key={w.id} i={i} x={x} step={step} />)}</View>}
          </View>
        )}
      </View>
      {wallets.length > 0 && (
        <View style={{ gap: 10 }}>
          <View style={s.section}><T t="title">Your wallets</T><View style={[s.row, { gap: 14 }]}><ViewSwitch value={view} onChange={(walletView) => useStore.getState().set({ walletView })} /><Press onPress={add} hitSlop={10} style={[s.row, { gap: 5 }]}><Icon name="plus" size={15} color={c.deep} /><T t="subStrong" c="deep">Add</T></Press></View></View>
          {kinds.length > 2 && <View style={{ flexDirection: 'row', gap: 6 }}>{kinds.map((k) => <Chip key={k} small label={k} on={on === k} onPress={() => setType(k)} />)}</View>}
          <Animated.View key={view + on} entering={FadeIn.duration(180)} style={view === 'grid' ? { flexDirection: 'row', flexWrap: 'wrap', gap: 10 } : { gap: 8 }}>
            {shown.map((w) => {
              const p = { wallet: w, sub: sub(w, view === 'grid'), amount: money(have.get(w.id) ?? 0), onOpen: openWallet };
              return view === 'grid' ? <View key={w.id} style={{ width: cell }}><WalletSquare {...p} /></View> : <WalletBar key={w.id} {...p} />;
            })}
            {view === 'grid' && <Press scale={0.96} onPress={add} style={[s.center, { width: cell, height: 116, borderRadius: 20, borderWidth: 1.2, borderStyle: 'dashed', borderColor: c.slate, gap: 6 }]}><Icon name="plus" size={18} color={c.deep} /><T t="footStrong" c="deep">Add a wallet</T></Press>}
          </Animated.View>
        </View>
      )}
    </Screen>
  );
}
