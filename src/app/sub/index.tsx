import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { ServiceTile } from '@/components/bill-tile';
import { IconPicker } from '@/components/icon-picker';
import { confirm, toast } from '@/components/overlays';
import { WalletSheet, WheelSheet } from '@/components/pickers';
import { SUB_LOGOS } from '@/components/sub-logos';
import { Button, Card, cheer, Field, Row, s, Screen, Segmented, T } from '@/components/ui';
import { nextDue, REMIND_DAYS } from '@/domain/budget';
import { dayKey, fromKey, fullDate } from '@/domain/dates';
import { peso, showTyped, toNumber } from '@/domain/money';
import { SUB_ICONS, subIcon } from '@/domain/services';
import { labelOf } from '@/domain/types';
import { useNow, useStore } from '@/store';
import { TYPE, useColors } from '@/theme';

export default function SubForm() {
  const c = useColors();
  const now = useNow();
  const p = useLocalSearchParams<{ id?: string; service?: string; name?: string }>();
  const { bills, wallets } = useStore();
  const old = bills.find((b) => b.id === p.id);
  const service = old?.service ?? p.service;
  const before = old && dayKey(nextDue(old, now));
  const [name, setName] = useState(old?.name ?? p.service ?? p.name ?? '');
  const [icon, setIcon] = useState(old?.icon ?? subIcon(service ?? ''));
  const [amount, setAmount] = useState(old ? String(old.amount) : '');
  const [often, setOften] = useState<'month' | 'year'>(old?.month === undefined ? 'month' : 'year');
  const [next, setNext] = useState(before ?? '');
  const [walletId, setWallet] = useState(wallets.find((w) => w.id === old?.walletId)?.id ?? '');
  const [pick, setPick] = useState<'date' | 'wallet'>();
  const close = () => setPick(undefined);
  const ok = !!name.trim() && toNumber(amount) > 0 && !!next;
  const save = () => {
    const day = fromKey(next);
    const moved = next !== before;
    useStore.getState().saveBill({
      id: old?.id, name: name.trim(), icon, amount: toNumber(amount), walletId, sub: true, service,
      // Looking at an old payment is fine: the dates after it are worked out from its day.
      dueDay: moved ? day.getDate() : old!.dueDay,
      month: often === 'year' ? day.getMonth() : undefined,
      ...(moved && { from: next < dayKey(now) ? dayKey(now) : next }),
    });
    cheer();
    if (old) router.back();
    else router.dismissTo({ pathname: '/plan', params: { tab: 'Subscriptions' } });
    toast(old ? 'Subscription saved' : `${name.trim()} added`);
  };
  const remove = async () => {
    if (!old || !(await confirm({ title: `Delete ${old.name}?`, message: 'Capsy stops setting money aside for it. To stop paying, cancel it with the service too.', yes: 'Delete subscription', no: 'Keep it' }))) return;
    useStore.getState().removeBill(old.id);
    router.back();
    toast(`${old.name} deleted`);
  };
  return (
    <Screen title={old ? 'Edit subscription' : 'New subscription'} left={old ? 'close' : 'left'} footer={<><Button label={old ? 'Save subscription' : 'Add subscription'} disabled={!ok} onPress={save} />{old && <Button label="Delete subscription" kind="quiet" onPress={remove} />}</>}>
      <Card i={0} style={{ gap: 16 }}>
        <View style={s.row}>
          <ServiceTile service={service} icon={icon} size={58} />
          <View style={{ flex: 1 }}><T t="foot" c="slateDeep">Subscription</T><TextInput autoFocus={!old && !name} accessibilityLabel="Subscription name" value={name} onChangeText={setName} maxLength={24} placeholder="ex. gym membership" placeholderTextColor={c.slate} selectionColor={c.main} style={[TYPE.title, { color: c.ink, height: 38, lineHeight: undefined, paddingVertical: 0 }]} /></View>
        </View>
        {!(service && SUB_LOGOS[service]) && <IconPicker icons={SUB_ICONS} value={icon} onChange={setIcon} />}
      </Card>
      <Segmented items={[{ value: 'month', label: 'Every month' }, { value: 'year', label: 'Every year' }]} value={often} onChange={setOften} />
      <Card i={1} pad={2} style={{ paddingHorizontal: 16 }}>
        <Field label={often === 'month' ? 'Price a month' : 'Price a year'} prefix="₱" placeholder="ex. 549" keyboardType="decimal-pad" maxLength={11} value={amount ? showTyped(amount) : ''} onChangeText={(t) => setAmount(t.replace(/[^\d.]/g, ''))} />
        <Row title="Next payment" right={next ? fullDate(fromKey(next)) : undefined} hint="Choose a date" chevron onPress={() => setPick('date')} />
        <Row title="Paid from" right={labelOf(wallets, walletId)} hint="Optional" chevron last onPress={() => setPick('wallet')} />
      </Card>
      <T t="foot" c="slateDeep" style={{ paddingHorizontal: 6 }}>{often === 'year' && toNumber(amount) > 0 ? `About ${peso(Math.round(toNumber(amount) / 12))} a month. ` : ''}Capsy reminds you {REMIND_DAYS} days before each payment, so you can still cancel. On a free trial? Choose the day it ends.</T>
      <WheelSheet open={pick === 'date'} onClose={close} title="When is the next payment?" sub="Capsy works out the ones after it." value={next || undefined} onPick={setNext} />
      <WalletSheet open={pick === 'wallet'} onClose={close} value={walletId} onPick={setWallet} title="Paid from" none="Your balances stay the same" />
    </Screen>
  );
}
