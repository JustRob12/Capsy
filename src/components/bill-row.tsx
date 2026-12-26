import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { partsPaid } from '@/domain/budget';
import { daysBetween, inDays, longDate } from '@/domain/dates';
import { peso } from '@/domain/money';
import { type Bill, walletLabel } from '@/domain/types';
import { useNow, useStore } from '@/store';
import { BillTile } from './bill-tile';
import { toast } from './overlays';
import { Sheet } from './sheet';
import { Button, cheer, Row } from './ui';

export function BillRow({ bill, date, last, note, money = peso }: { bill: Bill; date: Date; last?: boolean; note?: string; money?: (n: number) => string }) {
  const now = useNow();
  const [open, setOpen] = useState(false);
  const wallet = useStore((s) => s.wallets.find((w) => w.id === bill.walletId));
  const pay = () => {
    setOpen(false);
    const st = useStore.getState();
    const before = { entries: st.entries, bills: st.bills };
    st.payBill(bill.id, date);
    cheer();
    toast(`${bill.name} is paid`, () => useStore.setState(before));
  };
  const n = daysBetween(now, date);
  return (
    <>
      <Row tile={<BillTile bill={bill} />} title={bill.name} sub={longDate(date)} right={money(bill.amount)} note={note ?? (n < 0 ? 'Overdue' : inDays(n))} last={last} onPress={() => setOpen(true)} />
      <Sheet open={open} onClose={() => setOpen(false)} title={bill.name} sub={`Due ${longDate(date)}`}>
        <Row icon="card" title={wallet ? walletLabel(wallet) : 'No wallet'} sub={wallet ? 'Paid from' : 'Balances stay the same'} right={money(bill.amount)} note={bill.parts ? `Payment ${partsPaid(bill) + 1} of ${bill.parts.count}` : bill.month === undefined ? 'Every month' : 'Every year'} last />
        <View style={{ gap: 8 }}>
          <Button label="Mark as paid" onPress={pay} />
          <Button label={bill.parts ? 'See all payments' : bill.sub ? 'Edit subscription' : 'Edit bill'} kind="soft" onPress={() => { setOpen(false); router.push(bill.parts ? `/part/${bill.id}` : { pathname: bill.sub ? '/sub' : '/bill', params: { id: bill.id } }); }} />
        </View>
      </Sheet>
    </>
  );
}
