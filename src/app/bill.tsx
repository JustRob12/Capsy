import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { IconPicker } from '@/components/icon-picker';
import { confirm, toast } from '@/components/overlays';
import { WalletSheet } from '@/components/pickers';
import { Button, Card, cheer, Field, IconTile, Row, s, Screen, T } from '@/components/ui';
import { BILL_ICONS } from '@/domain/catalog';
import { peso, showTyped, toNumber } from '@/domain/money';
import { labelOf } from '@/domain/types';
import { useStore } from '@/store';
import { TYPE, useColors } from '@/theme';

const GUESS: [RegExp, string][] = [[/electric|meralco|power|light/i, 'bolt'], [/internet|wifi|fiber|pldt|globe|converge/i, 'wifi'], [/water|maynilad/i, 'drop'], [/phone|load|smart|postpaid/i, 'phone'], [/rent|condo|house|dues/i, 'home'], [/car|motor|loan/i, 'car'], [/netflix|spotify|disney|youtube/i, 'film'], [/insur|health|medic|philhealth/i, 'heart']];

export default function BillForm() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { bills, wallets, settings } = useStore();
  const hasJob = settings.jobs.length > 0;
  const old = bills.find((b) => b.id === id);
  const [name, setName] = useState(old?.name ?? '');
  const [icon, setIcon] = useState(old?.icon);
  const [amount, setAmount] = useState(old ? String(old.amount) : '');
  const [day, setDay] = useState(old ? String(old.dueDay) : '');
  const [walletId, setWallet] = useState(wallets.find((w) => w.id === old?.walletId)?.id ?? '');
  const [pick, setPick] = useState(false);
  const shown = icon ?? GUESS.find(([r]) => r.test(name))?.[1] ?? 'bolt';
  const due = Number(day);
  const ok = !!name.trim() && toNumber(amount) > 0 && due >= 1 && due <= 31;
  const save = () => {
    useStore.getState().saveBill({ id: old?.id, name: name.trim(), icon: shown, amount: toNumber(amount), dueDay: due, walletId });
    cheer();
    router.back();
    toast(old ? 'Bill saved' : `${peso(toNumber(amount))} will be set aside for ${name.trim()}`);
  };
  const remove = async () => {
    if (!old || !(await confirm({ title: `Delete ${old.name}?`, message: 'It will not be set aside any more. Payments you already logged stay in your history.', yes: 'Delete bill', no: 'Keep it' }))) return;
    useStore.getState().removeBill(old.id);
    router.back();
    toast(`${old.name} deleted`);
  };
  return (
    <Screen title={old ? 'Edit bill' : 'New bill'} left="close" footer={<><Button label={old ? 'Save bill' : 'Add bill'} disabled={!ok} onPress={save} />{old && <Button label="Delete bill" kind="quiet" onPress={remove} />}</>}>
      <Card i={0} style={{ gap: 16 }}>
        <View style={s.row}>
          <IconTile name={shown} size={58} color="#FFFFFF" bg={c.main} />
          <View style={{ flex: 1 }}><T t="foot" c="slateDeep">What is the bill?</T><TextInput autoFocus={!old} accessibilityLabel="Bill name" value={name} onChangeText={setName} maxLength={24} placeholder="ex. electric bill" placeholderTextColor={c.slate} selectionColor={c.main} style={[TYPE.title, { color: c.ink, height: 38, lineHeight: undefined, paddingVertical: 0 }]} /></View>
        </View>
        <IconPicker icons={BILL_ICONS} value={shown} onChange={setIcon} />
      </Card>
      <Card i={1} pad={2} style={{ paddingHorizontal: 16 }}>
        <Field label="Amount" prefix="₱" placeholder="ex. 2,180" keyboardType="decimal-pad" maxLength={11} value={amount ? showTyped(amount) : ''} onChangeText={(t) => setAmount(t.replace(/[^\d.]/g, ''))} />
        <Field label="Due day each month" placeholder="ex. 15" keyboardType="number-pad" maxLength={2} value={day} onChangeText={(t) => setDay(t.replace(/\D/g, ''))} />
        <Row title="Paid from" right={labelOf(wallets, walletId)} hint="Optional" chevron last onPress={() => setPick(true)} />
      </Card>
      <T t="foot" c="slateDeep" style={{ paddingHorizontal: 6 }}>{hasJob ? 'Capsy sets this aside in the cutoff when it is due.' : 'Capsy reminds you before it is due.'} {walletId ? 'Marking it as paid lowers this wallet.' : 'Without a wallet, marking it as paid leaves your balances alone.'} It does not pay the real bill.</T>
      <WalletSheet open={pick} onClose={() => setPick(false)} value={walletId} onPick={setWallet} title="Paid from" none="Your balances stay the same" />
    </Screen>
  );
}
