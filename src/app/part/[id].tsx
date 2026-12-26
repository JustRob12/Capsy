import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { BillTile } from '@/components/bill-tile';
import { Icon } from '@/components/icon';
import { toast } from '@/components/overlays';
import { PartBar } from '@/components/part-row';
import { Button, Card, cheer, enter, Round, Row, s, Screen, T } from '@/components/ui';
import { lastPart, openParts, partsLeft, partsPaid, REMIND_DAYS } from '@/domain/budget';
import { dayInMonth, daysBetween, fullDate, inDays, MONTHS } from '@/domain/dates';
import { labelOf } from '@/domain/types';
import { useMoney, useNow, useStore } from '@/store';
import { useColors } from '@/theme';

export default function PartDetail() {
  const c = useColors();
  const now = useNow();
  const { id } = useLocalSearchParams<{ id: string }>();
  const bill = useStore((x) => x.bills.find((b) => b.id === id));
  const wallets = useStore((x) => x.wallets);
  const remind = useStore((x) => x.settings.reminders.bills);
  const { money } = useMoney();
  if (!bill?.parts) return <Screen title="Installment"><T center c="slateDeep">This installment was deleted.</T></Screen>;
  const { count, to } = bill.parts;
  const done = partsPaid(bill);
  const next = openParts(bill)[0];
  const end = lastPart(bill);
  const pay = () => {
    const st = useStore.getState();
    const before = { entries: st.entries, bills: st.bills };
    st.payBill(bill.id, next);
    cheer();
    toast(done + 1 === count ? `${bill.name} is paid off` : `${MONTHS[next.getMonth()]} is paid`, () => useStore.setState(before));
  };
  return (
    <Screen title={bill.name} right={<Round icon="pencil" label="Edit installment" onPress={() => router.push({ pathname: '/part/new', params: { id } })} />} footer={next && <Button label={`Mark ${MONTHS[next.getMonth()]} as paid`} onPress={pay} />}>
      <Card i={0} style={{ gap: 16 }}>
        <View style={s.row}>
          <BillTile bill={bill} size={50} />
          <View style={{ flex: 1 }}><T t="large" numberOfLines={1} adjustsFontSizeToFit>{next ? `${money(partsLeft(bill) * bill.amount)} left` : 'All paid'}</T><T t="foot" c="slateDeep" numberOfLines={1}>of {money(count * bill.amount)}{to ? `, paid to ${to}` : ''}</T></View>
        </View>
        {count > 60 ? <PartBar done={done} count={count} /> : (
          <Animated.View entering={enter(1)} style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 }}>
            {Array.from({ length: count }, (_, i) => {
              const d = dayInMonth(end.getFullYear(), end.getMonth() - (count - 1 - i), 1);
              const paid = i < done;
              const now1 = i === done;
              return (
                <View key={i} accessible accessibilityLabel={`${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${paid ? 'paid' : now1 ? 'next' : 'not paid yet'}`} style={{ width: `${100 / 6}%`, alignItems: 'center', gap: 5 }}>
                  <View style={[s.center, { width: '86%', height: count > 18 ? 40 : 58, borderRadius: 15, backgroundColor: paid ? c.main : c.tint, borderWidth: now1 ? 1.5 : 0, borderColor: c.main }]}>{paid ? <Icon name="check" size={14} color="#FFFFFF" /> : now1 && <T t="tab" c="deep" allowFontScaling={false}>Next</T>}</View>
                  <T t="tab" c={now1 ? 'deep' : 'slateDeep'} allowFontScaling={false}>{MONTHS[d.getMonth()].slice(0, 3)}</T>
                </View>
              );
            })}
          </Animated.View>
        )}
        <View style={s.between}><T t="footStrong">{done} of {count} paid</T><T t="foot" c="slateDeep">{next ? `Done on ${fullDate(end)}` : 'Nothing left to pay'}</T></View>
      </Card>
      <Card i={1} pad={2} style={{ paddingHorizontal: 16 }}>
        {next && <Row title="Next payment" right={fullDate(next)} note={daysBetween(now, next) < 0 ? 'Overdue' : inDays(daysBetween(now, next))} />}
        <Row title="Each month" right={money(bill.amount)} />
        <Row title="Paid from" right={labelOf(wallets, bill.walletId) ?? 'No wallet'} last={!next} />
        {next && <Row title="Reminder" right={remind ? `${REMIND_DAYS} days before` : 'Off'} last onPress={() => router.push('/settings/reminders')} />}
      </Card>
      <T t="foot" c="slateDeep" style={{ paddingHorizontal: 6 }}>Marking a payment as paid only updates Capsy. It does not pay the real bill.</T>
    </Screen>
  );
}
