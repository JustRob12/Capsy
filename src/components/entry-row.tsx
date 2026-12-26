import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { categoryFor } from '@/domain/catalog';
import { clock, longDate } from '@/domain/dates';
import { peso } from '@/domain/money';
import { type Entry, walletLabel } from '@/domain/types';
import { useStore } from '@/store';
import { BillTile } from './bill-tile';
import { confirm, toast } from './overlays';
import { Sheet } from './sheet';
import { Button, Row } from './ui';

const iconFor = (e: Entry, bill?: string) =>
  bill ?? (e.kind === 'transfer' ? 'swap' : /coffee|cafe|milk ?tea/i.test(e.title) ? 'cup' : /grab|taxi|ride|car/i.test(e.title) && e.category === 'transport' ? 'car' : categoryFor(e.category).icon);

export function EntryRow({ entry: e, note, sub, plain, last, walletId, money = peso }: { entry: Entry; note?: string; sub?: string; plain?: boolean; last?: boolean; walletId?: string; money?: (n: number, opts?: { sign?: boolean }) => string }) {
  const [open, setOpen] = useState(false);
  const wallets = useStore((s) => s.wallets);
  const bill = useStore((s) => s.bills.find((b) => b.id === e.billId));
  const named = (id?: string) => { const w = wallets.find((x) => x.id === id); return w && walletLabel(w); };
  const wallet = named(e.walletId) ?? (e.walletId ? 'Deleted wallet' : 'No wallet');
  const to = named(e.toWalletId);
  const came = e.kind === 'income' || (!!walletId && e.toWalletId === walletId);
  const amount = plain || (e.kind === 'transfer' && !walletId) ? money(e.amount) : money(came ? e.amount : -e.amount, { sign: true });
  const { title } = e;
  const icon = iconFor(e, bill?.icon);
  const remove = async () => {
    setOpen(false);
    const yes = await confirm({
      title: e.kind === 'expense' ? 'Delete this expense?' : 'Delete this entry?',
      message: `${title}, ${money(e.amount)}, on ${longDate(new Date(e.date))}. ${e.walletId ? `The amount goes back to how ${wallet} was before.` : 'Your wallets stay as they are.'}`,
      yes: 'Delete', no: 'Keep it',
    });
    if (!yes) return;
    const st = useStore.getState();
    const before = { entries: st.entries, bills: st.bills };
    st.removeEntries([e.id]);
    toast('Entry deleted', () => useStore.setState(before));
  };
  return (
    <>
      <Row icon={icon} tile={bill && <BillTile bill={bill} />} title={title} sub={sub ?? (to ? `${wallet} to ${to}` : wallet)} right={amount} note={note} last={last} onPress={() => setOpen(true)} />
      <Sheet open={open} onClose={() => setOpen(false)} title={title} sub={`${longDate(new Date(e.date))}, ${clock(new Date(e.date))}`}>
        <View>
          <Row icon={icon} title={categoryFor(e.category).name} sub="Category" right={amount} note="Amount" />
          <Row icon="card" title={wallet} sub={e.kind === 'income' ? 'Paid into' : 'Paid from'} right={to} note={to && 'Moved to'} last={!e.trip} />
          {e.trip && <Row icon="car" title={`${e.trip.from} to ${e.trip.to}`} sub={`Left ${clock(new Date(e.trip.leftAt))}, arrived ${clock(new Date(e.trip.arrivedAt))}`} last />}
        </View>
        <View style={{ gap: 8 }}>
          {(e.kind === 'expense' || e.kind === 'income') && !e.billId && <Button label="Edit" kind="soft" onPress={() => { setOpen(false); router.push({ pathname: '/add', params: { id: e.id } }); }} />}
          <Button label="Delete" kind="quiet" onPress={remove} />
        </View>
      </Sheet>
    </>
  );
}
