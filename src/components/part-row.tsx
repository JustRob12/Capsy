import { router } from 'expo-router';
import { View } from 'react-native';
import { partsLeft, partsPaid } from '@/domain/budget';
import { shortDate } from '@/domain/dates';
import { peso } from '@/domain/money';
import type { Bill } from '@/domain/types';
import { useColors } from '@/theme';
import { BillTile } from './bill-tile';
import { Bar, Press, s, T } from './ui';

/** One block for each payment. Very long loans get a plain bar, because the blocks would be too thin. */
export function PartBar({ done, count, bg }: { done: number; count: number; bg?: string }) {
  const c = useColors();
  if (count > 48) return <Bar value={done / count} height={14} color={c.main} bg={bg ?? c.tint} />;
  return (
    <View style={{ flexDirection: 'row', gap: count > 24 ? 2 : 4 }}>
      {Array.from({ length: count }, (_, i) => <View key={i} style={{ flex: 1, height: 14, borderRadius: 7, backgroundColor: i < done ? c.main : (bg ?? c.tint) }} />)}
    </View>
  );
}

/** An installment with how far it is paid. */
export function PartRow({ bill, date, money = peso }: { bill: Bill; date?: Date; money?: (n: number) => string }) {
  const done = partsPaid(bill);
  const { count, to } = bill.parts!;
  return (
    <Press scale={0.98} onPress={() => router.push(`/part/${bill.id}`)} style={{ gap: 11 }}>
      <View style={s.row}>
        <BillTile bill={bill} />
        <View style={{ flex: 1 }}><T t="headline" numberOfLines={1}>{bill.name}</T>{!!to && <T t="foot" c="slateDeep" numberOfLines={1}>{to}</T>}</View>
        <View style={{ alignItems: 'flex-end' }}><T t="amount">{money(bill.amount)}</T><T t="foot" c="slateDeep">{date ? shortDate(date) : 'Paid off'}</T></View>
      </View>
      <PartBar done={done} count={count} />
      <View style={s.between}><T t="footStrong">{done} of {count} paid</T><T t="foot" c="slateDeep">{done < count ? `${money(partsLeft(bill) * bill.amount)} left` : 'Nothing left to pay'}</T></View>
    </Press>
  );
}
