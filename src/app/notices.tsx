import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { BillRow } from '@/components/bill-row';
import { turnOnNotifications } from '@/components/turn-on';
import { Button, Card, Empty, Round, Row, Screen, Section, T } from '@/components/ui';
import { dueSoon, REMIND_DAYS } from '@/domain/budget';
import { notificationsAllowed } from '@/services/reminders';
import { useData, useMoney, useNow, useSummary } from '@/store';

/** What needs attention now. The bell on Home and the bill notifications open this. */
export default function Notices() {
  const { bills } = useData();
  const now = useNow();
  const { money } = useMoney();
  const { period } = useSummary();
  const list = dueSoon(bills, period, now);
  const [allowed, setAllowed] = useState(true);
  useEffect(() => {
    const check = () => { notificationsAllowed().then(setAllowed).catch(() => {}); };
    check();
    // Coming back from the phone's settings.
    const sub = AppState.addEventListener('change', (state) => { if (state === 'active') check(); });
    return () => sub.remove();
  }, []);
  return (
    <Screen title="Notifications" right={<Round icon="gear" label="Reminder settings" onPress={() => router.push('/settings/reminders')} />}>
      {!allowed && (
        <Card i={0} style={{ gap: 12 }}>
          <Row icon="bell" title="Phone notifications are off" sub="Bills only show inside Capsy" last />
          <Button label="Turn on" onPress={async () => setAllowed(await turnOnNotifications())} />
        </Card>
      )}
      {list.length ? (
        <Section i={1} title="Bills due soon">
          <Card pad={4} style={{ paddingHorizontal: 16 }}>{list.map((b, i) => <BillRow key={b.bill.id + b.date.getTime()} bill={b.bill} date={b.date} last={i === list.length - 1} money={money} />)}</Card>
          <T t="foot" c="slateDeep" style={{ paddingHorizontal: 6 }}>Tap a bill to mark it as paid. It leaves this list when you do.</T>
        </Section>
      ) : bills.length ? <Empty icon="checkCircle" title="Nothing is due soon" text={`A bill shows here, and on your phone, ${REMIND_DAYS} days before it is due.`} />
        : <Empty icon="calendar" title="No bills yet" text={`Add a bill and Capsy reminds you ${REMIND_DAYS} days before it is due.`} action="Add a bill" onAction={() => router.push('/bill')} />}
    </Screen>
  );
}
