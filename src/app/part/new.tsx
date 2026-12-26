import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { lenderLogo, ServiceTile } from '@/components/bill-tile';
import { IconPicker } from '@/components/icon-picker';
import { confirm, toast } from '@/components/overlays';
import { PartBar } from '@/components/part-row';
import { InputSheet, WalletSheet, WheelSheet } from '@/components/pickers';
import { Button, Card, cheer, Chip, Field, Round, Row, s, Screen, T } from '@/components/ui';
import { openParts, partsPaid, REMIND_DAYS } from '@/domain/budget';
import { dayInMonth, dayKey, fromKey, fullDate } from '@/domain/dates';
import { peso, showTyped, toNumber } from '@/domain/money';
import { labelOf } from '@/domain/types';
import { useStore } from '@/store';
import { TYPE, useColors } from '@/theme';

const ICONS = ['bag', 'phone', 'laptop', 'car', 'home', 'film', 'medkit', 'gift'];
const GUESS: [RegExp, string][] = [[/phone|cell|tablet/i, 'phone'], [/laptop|computer|\bpc\b/i, 'laptop'], [/motor|car\b|bike|vehicle/i, 'car'], [/house|condo|\blot\b|aircon|ref|washing|furniture|bed|sofa/i, 'home'], [/tv|camera|speaker/i, 'film'], [/dental|brace|hospital|medical/i, 'medkit']];
const MONTHS_LIST = [3, 6, 12, 18, 24];

export default function PartForm() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { bills, wallets } = useStore();
  const old = bills.find((b) => b.id === id && b.parts);
  const before = old && dayKey(openParts(old)[0] ?? fromKey(old.from!));
  const [name, setName] = useState(old?.name ?? '');
  const [icon, setIcon] = useState(old?.icon);
  const [icons, showIcons] = useState(false);
  const [to, setTo] = useState(old?.parts?.to ?? '');
  const [amount, setAmount] = useState(old ? String(old.amount) : '');
  const [next, setNext] = useState(before ?? '');
  const [walletId, setWallet] = useState(wallets.find((w) => w.id === old?.walletId)?.id ?? '');
  const [count, setCount] = useState(old?.parts?.count ?? 0);
  const [done, setDone] = useState(old ? partsPaid(old) : 0);
  const [pick, setPick] = useState<'date' | 'wallet' | 'count'>();
  const close = () => setPick(undefined);
  // Payments logged in Capsy stay counted. Deleting one is done from its entry.
  const least = old?.paid.length ?? 0;
  const most = Math.max(least, count - (old && !openParts(old).length ? 0 : 1));
  const shown = icon ?? GUESS.find(([r]) => r.test(name))?.[1] ?? 'bag';
  const logo = lenderLogo(to.trim());
  const each = toNumber(amount);
  const left = count - done;
  const ok = !!name.trim() && each > 0 && !!next && count > 0 && done <= count;
  const months = (n: number) => { setCount(n); setDone(Math.max(least, Math.min(done, n - 1))); };
  const last = next && count ? dayInMonth(fromKey(next).getFullYear(), fromKey(next).getMonth() + left - 1, next === before ? old!.dueDay : fromKey(next).getDate()) : undefined;
  const save = () => {
    const moved = next !== before;
    useStore.getState().saveBill({
      id: old?.id, name: name.trim(), icon: shown, amount: each, walletId,
      dueDay: moved ? fromKey(next).getDate() : old!.dueDay,
      from: moved ? next : old!.from,
      parts: { count, before: done - least, to: to.trim() || undefined },
    });
    cheer();
    if (old) router.back();
    else router.dismissTo({ pathname: '/plan', params: { tab: 'Installments' } });
    toast(old ? 'Installment saved' : `${name.trim()} added`);
  };
  const remove = async () => {
    if (!old || !(await confirm({ title: `Delete ${old.name}?`, message: 'Capsy stops counting its payments. The ones you already logged stay in your history.', yes: 'Delete installment', no: 'Keep it' }))) return;
    router.dismissTo({ pathname: '/plan', params: { tab: 'Installments' } });
    setTimeout(() => { useStore.getState().removeBill(old.id); toast(`${old.name} deleted`); }, 350);
  };
  return (
    <Screen title={old ? 'Edit installment' : 'New installment'} left={old ? 'close' : 'left'} footer={<><Button label={old ? 'Save installment' : 'Add installment'} disabled={!ok} onPress={save} />{old && <Button label="Delete installment" kind="quiet" onPress={remove} />}</>}>
      <Card i={0} style={{ gap: 14 }}>
        <View style={s.row}>
          <ServiceTile icon={shown} logo={logo} size={50} />
          <View style={{ flex: 1 }}><T t="foot" c="slateDeep">What is it for?</T><TextInput autoFocus={!old} accessibilityLabel="What is it for" value={name} onChangeText={setName} maxLength={24} placeholder="ex. phone" placeholderTextColor={c.slate} selectionColor={c.main} style={[TYPE.title, { color: c.ink, height: 34, lineHeight: undefined, paddingVertical: 0 }]} /></View>
          {!logo && <Round icon="pencil" label="Change the icon" size={38} bg="transparent" color={c.slateDeep} onPress={() => showIcons(!icons)} />}
        </View>
        {icons && !logo && <IconPicker icons={ICONS} value={shown} onChange={setIcon} />}
      </Card>
      <Card i={1} pad={2} style={{ paddingHorizontal: 16 }}>
        <Field label="Paid to" placeholder="ex. Home Credit" value={to} onChangeText={setTo} maxLength={24} />
        <Field label="Each month" prefix="₱" placeholder="ex. 1,850" keyboardType="decimal-pad" maxLength={11} value={amount ? showTyped(amount) : ''} onChangeText={(t) => setAmount(t.replace(/[^\d.]/g, ''))} />
        <Row title="Next payment" right={next ? fullDate(fromKey(next)) : undefined} hint="Choose a date" chevron onPress={() => setPick('date')} />
        <Row title="Paid from" right={labelOf(wallets, walletId)} hint="Optional" chevron last onPress={() => setPick('wallet')} />
      </Card>
      <Card i={2} style={{ gap: 12, paddingBottom: 6 }}>
        <T>How many months?</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {MONTHS_LIST.map((n) => <Chip key={n} small bg={c.page} label={String(n)} on={count === n} onPress={() => months(n)} />)}
          <Chip small bg={c.page} label={count && !MONTHS_LIST.includes(count) ? String(count) : 'Other'} on={count > 0 && !MONTHS_LIST.includes(count)} onPress={() => setPick('count')} />
        </View>
        <Row title="Already paid" sub="Payments before today" last>
          <View style={[s.row, { gap: 10 }]}>
            <Round icon="minus" label="One less" size={34} color={c.main} bg={c.tint} onPress={() => setDone(Math.max(least, done - 1))} />
            <T t="amount" style={{ minWidth: 22, textAlign: 'center' }}>{done}</T>
            <Round icon="plus" label="One more" size={34} color={c.main} bg={c.tint} onPress={() => setDone(Math.min(most, done + 1))} />
          </View>
        </Row>
      </Card>
      {ok && last && left > 0 ? (
        <View style={{ backgroundColor: c.tint, borderRadius: 22, padding: 16, gap: 10 }}>
          <T t="headline" c="deep">{left} {left === 1 ? 'payment' : 'payments'} left, {peso(left * each)}</T>
          <PartBar done={done} count={count} bg={c.card} />
          <T t="foot" c="slateDeep">The last one is on {fullDate(last)}.</T>
        </View>
      ) : <T t="foot" c="slateDeep" style={{ paddingHorizontal: 6 }}>Capsy counts the payments that are left, and reminds you {REMIND_DAYS} days before each one.</T>}
      <WheelSheet open={pick === 'date'} onClose={close} title="When is the next payment?" sub="Capsy works out the ones after it." value={next || undefined} onPick={setNext} />
      <WalletSheet open={pick === 'wallet'} onClose={close} value={walletId} onPick={setWallet} title="Paid from" none="Your balances stay the same" />
      <InputSheet open={pick === 'count'} onClose={close} number title="How many months in all?" value={count ? String(count) : ''} placeholder="ex. 36" max={3} onSave={(v) => { const n = Math.round(toNumber(v)); if (n > least && n <= 360) months(n); }} />
    </Screen>
  );
}
