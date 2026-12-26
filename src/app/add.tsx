import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { BackHandler, ScrollView, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeOut, useAnimatedStyle, withSpring, withTiming } from 'react-native-reanimated';
import { Amount } from '@/components/amount';
import { Icon } from '@/components/icon';
import { Keypad } from '@/components/keypad';
import { confirm, toast } from '@/components/overlays';
import { DateSheet, InputSheet, WalletSheet } from '@/components/pickers';
import { Button, buzz, Card, cheer, Chip, Empty, enter, Press, Round, s, Screen, Segmented, T } from '@/components/ui';
import { balance } from '@/domain/budget';
import { categoryFor, expenseCategories, INCOMES, isIncome, type Category } from '@/domain/catalog';
import { clock, dayKey, fromKey, relativeDay } from '@/domain/dates';
import { peso, toNumber, typeKey } from '@/domain/money';
import { walletLabel, type CategoryId, type IncomePreset, type Trip } from '@/domain/types';
import { saveFare, usualWallet } from '@/services/responses';
import { useNow, useStore, useSummary } from '@/store';
import { SPRING } from '@/motion';
import { useColors } from '@/theme';

function Pick({ cat, on, left, width, onPress, onLongPress }: { onLongPress?: () => void; cat: Category; on: boolean; left?: number; width: number; onPress: () => void }) {
  const c = useColors();
  const a = useAnimatedStyle(() => ({ backgroundColor: withTiming(on ? c.main : c.card, { duration: 180 }), transform: [{ scale: withSpring(on ? 1.06 : 1, SPRING) }] }));
  return (
    <Press onPress={onPress} onLongPress={onLongPress} accessibilityLabel={cat.name} accessibilityState={{ selected: on }} style={{ width, alignItems: 'center', gap: 6 }}>
      <Animated.View style={[s.center, { width: 52, height: 52, borderRadius: 18 }, a]}><Icon name={cat.icon} size={23} color={on ? '#FFFFFF' : c.main} /></Animated.View>
      <View style={{ alignItems: 'center' }}>
        <T t="footStrong" numberOfLines={1}>{cat.name}</T>
        {left !== undefined && <T t="tab" c={left < 0 ? 'over' : 'slateDeep'} numberOfLines={1} style={{ fontWeight: '400' }}>{left < 0 ? `${peso(-left)} over` : `${peso(left)} left`}</T>}
      </View>
    </Press>
  );
}

export default function Add() {
  const c = useColors();
  const { width, height } = useWindowDimensions();
  const params = useLocalSearchParams<{ id?: string; day?: string; trip?: string; kind?: string; walletId?: string; amount?: string }>();
  const { wallets, entries, settings } = useStore();
  const now = useNow();
  const sum = useSummary();
  const editing = entries.find((e) => e.id === params.id);
  const trip: Trip | undefined = params.trip ? JSON.parse(params.trip) : editing?.trip;
  const [kind, setKind] = useState<'expense' | 'income' | 'transfer'>((editing?.kind as 'expense') ?? (params.kind === 'income' ? 'income' : 'expense'));
  const [typed, setTyped] = useState(editing ? String(editing.amount) : (params.amount ?? ''));
  const [cat, setCat] = useState<CategoryId>(editing && !isIncome(editing.category) ? editing.category : (trip ? 'transport' : 'food'));
  const [from, setFrom] = useState<CategoryId>(editing && isIncome(editing.category) ? editing.category : 'income');
  const [walletId, setWalletId] = useState(editing?.walletId ?? params.walletId ?? usualWallet());
  const [day, setDay] = useState(editing ? dayKey(new Date(editing.date)) : trip ? dayKey(new Date(trip.arrivedAt)) : (params.day ?? dayKey(now)));
  const [note, setNote] = useState(editing && editing.title !== categoryFor(editing.category).name ? editing.title : '');
  const [sheet, setSheet] = useState<'wallet' | 'date' | 'note'>();
  const wallet = wallets.find((w) => w.id === walletId) ?? wallets[0];
  const amount = toNumber(typed);
  const before = editing?.kind === 'expense' && sum.byDay.some((d) => d.key === dayKey(new Date(editing.date))) ? editing.amount : 0;
  const counts = sum.byDay.some((d) => d.key === day);
  const left = sum.left + (kind === 'expense' ? before - (counts ? amount : 0) : counts ? amount : 0);
  const over = sum.hasJob && left < 0;
  // Without a payday to plan for, the wallet's balance is what matters.
  const rest = wallet ? balance(wallet, editing ? entries.filter((e) => e !== editing) : entries) + (kind === 'income' ? amount : -amount) : 0;
  const hint = !sum.hasJob ? `${wallet ? walletLabel(wallet) : ''} ${rest < 0 ? (wallet?.credit ? 'will owe' : 'is short by') : amount ? 'will have' : 'has'} ${peso(Math.abs(rest))}` : kind === 'income' && amount && counts && left >= 0 ? `Adds ${peso(Math.floor(amount / sum.daysLeft))} a day until payday` : left < 0 ? `${peso(-left)} over your plan` : `${amount ? 'Leaves ' : ''}${peso(Math.floor(left / sum.daysLeft))} a day until payday`;
  const short = height < 780;

  const close = async () => {
    if (amount && !editing && !(await confirm({ title: 'Leave without saving?', message: `The ${peso(amount)} you typed will be lost.`, icon: 'pencil', yes: 'Leave', no: 'Keep typing' }))) return;
    if (router.canGoBack()) router.back();
    else router.replace('/home');
  };
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { if (!sheet) close(); return true; });
    return () => sub.remove();
  });
  const save = () => {
    if (!amount || !wallet) return buzz();
    const st = useStore.getState();
    const base = editing && dayKey(new Date(editing.date)) === day ? new Date(editing.date) : fromKey(day);
    if (base.getTime() === fromKey(day).getTime()) base.setHours(now.getHours(), now.getMinutes());
    const category = kind === 'income' ? from : cat;
    const title = note || (trip && kind === 'expense' ? `Fare to ${trip.to}` : categoryFor(category).name);
    const e = { kind: kind as 'expense' | 'income', title, amount, category, walletId: wallet.id, date: base.toISOString() };
    if (editing) {
      st.updateEntry(editing.id, e);
      toast('Changes saved');
    } else {
      const ids = trip && kind === 'expense' && !note && cat === 'transport' ? saveFare(trip, amount, wallet.id) : st.addEntries([{ ...e, trip: kind === 'expense' ? trip : undefined }]);
      toast(`${title}, ${peso(amount)} saved`, () => useStore.getState().removeEntries(ids));
    }
    cheer();
    if (router.canGoBack()) router.back();
    else router.replace('/home');
  };

  const mine = settings.incomePresets.filter((p) => !p.gone);
  // A preset that was just made is the one the person wants to use.
  const known = useRef(mine.length);
  const choose = (p: IncomePreset) => {
    const on = from !== p.id;
    setFrom(on ? p.id : 'income');
    if (on && p.amount && !toNumber(typed)) setTyped(String(p.amount));
    if (on && p.walletId && wallets.some((w) => w.id === p.walletId)) setWalletId(p.walletId);
  };
  useEffect(() => {
    if (mine.length > known.current) choose(mine[mine.length - 1]);
    known.current = mine.length;
  });
  const grid = !mine.length && height >= 820;
  const wide = grid ? (width - 20) / 4 : (width - 20) / 4.25;
  const picks = (
    <>
      {[...mine, ...INCOMES].map((p) => <Pick key={p.id} cat={p} on={from === p.id} width={wide} onPress={() => choose(p)} onLongPress={mine.includes(p) ? () => router.push({ pathname: '/income/new', params: { id: p.id } }) : undefined} />)}
      <Press onPress={() => router.push('/income/new')} accessibilityLabel="New income preset" style={{ width: wide, alignItems: 'center', gap: 6 }}>
        <View style={[s.center, { width: 52, height: 52, borderRadius: 18, borderWidth: 1.2, borderStyle: 'dashed', borderColor: c.slate }]}><Icon name="plus" size={22} color={c.main} /></View>
        <T t="footStrong">New</T>
      </Press>
    </>
  );
  if (!wallet)
    return <Screen title="New entry" left="close"><Empty icon="card" title="Add a wallet first" text="Every entry comes out of a wallet, such as your cash or GCash." action="Add a wallet" onAction={() => router.replace('/wallet/choose')} /></Screen>;
  return (
    <Screen title={editing ? 'Edit entry' : 'New entry'} left="close" onLeft={close} scroll={false} gap={short ? 10 : 16}
      right={editing ? undefined : <View style={{ flexDirection: 'row', gap: 8 }}><Round icon="mic" label="Say it" onPress={() => router.replace('/say')} /><Round icon="scan" label="Scan a receipt" onPress={() => router.replace('/scan')} /></View>}
      footer={<Button label={amount ? (editing ? 'Save changes' : `Save ${peso(amount)} ${trip ? 'fare' : kind}`) : 'Type an amount'} disabled={!amount} onPress={save} />}>
      <Animated.View entering={enter(0)}>
        <Segmented items={[{ value: 'expense', label: 'Expense' }, { value: 'income', label: 'Income' }, ...(editing ? [] : [{ value: 'transfer' as const, label: 'Transfer' }])]} value={kind} onChange={(v) => { if (v === 'transfer') router.replace({ pathname: '/transfer', params: { amount: typed, swap: '1' } }); else setKind(v); }} />
      </Animated.View>
      <Animated.View entering={enter(1)}><Amount typed={typed} hint={hint} over={over || (!sum.hasJob && rest < 0 && !wallet?.credit)} /></Animated.View>
      {trip ? (
        <Card i={2} pad={14} style={{ gap: 12 }}>
          {[[trip.from, `Left ${clock(new Date(trip.leftAt))}`, c.slate], [trip.to, `Arrived ${clock(new Date(trip.arrivedAt))}`, c.main]].map(([place, time, color]) => (
            <View key={time} style={[s.row, { gap: 10 }]}><View style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 5, borderColor: color }} /><T t="headline" style={{ flex: 1 }} numberOfLines={1}>{place}</T><T t="foot" c="slateDeep">{time}</T></View>
          ))}
        </Card>
      ) : kind === 'expense' ? (
        <Animated.View entering={enter(2)} exiting={FadeOut.duration(120)} style={{ marginHorizontal: -16 }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 12, paddingVertical: 3 }} keyboardShouldPersistTaps="handled">
            {expenseCategories(settings.budgets, editing && !isIncome(editing.category) ? editing.category : undefined).map((x) => <Pick key={x.id} cat={x} on={cat === x.id} width={(width - 20) / 4.25} left={settings.budgets[x.id] === undefined ? undefined : settings.budgets[x.id]! - (sum.byCategory[x.id] ?? 0) - (cat === x.id ? amount : 0)} onPress={() => setCat(x.id)} />)}
          </ScrollView>
        </Animated.View>
      ) : (
        <Animated.View entering={FadeIn.duration(180)} style={grid ? { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12, marginHorizontal: -6 } : { marginHorizontal: -16 }}>
          {grid ? picks : <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 12, paddingVertical: 3 }}>{picks}</ScrollView>}
        </Animated.View>
      )}
      <Animated.View entering={FadeIn.delay(160)} style={{ marginHorizontal: -16 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
          <Chip icon="card" label={walletLabel(wallet)} onPress={() => setSheet('wallet')} />
          <Chip icon="calendar" label={relativeDay(fromKey(day), now)} onPress={() => setSheet('date')} />
          <Chip icon="pencil" label={note || 'Note'} onPress={() => setSheet('note')} />
        </ScrollView>
      </Animated.View>
      <View style={{ flex: 1 }} />
      <Animated.View entering={enter(3)}><Keypad onKey={(k) => setTyped(typeKey(typed, k))} /></Animated.View>
      <WalletSheet open={sheet === 'wallet'} onClose={() => setSheet(undefined)} value={wallet.id} onPick={setWalletId} title={kind === 'income' ? 'Where did it go?' : 'Paid from'} />
      <DateSheet open={sheet === 'date'} onClose={() => setSheet(undefined)} value={day} onPick={setDay} />
      <InputSheet open={sheet === 'note'} onClose={() => setSheet(undefined)} title={kind === 'income' ? 'What is it for?' : 'What did you buy?'} value={note} onSave={setNote} placeholder={kind === 'income' ? 'ex. logo for a client' : 'ex. lunch with friends'} />
    </Screen>
  );
}
