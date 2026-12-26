import { Image } from 'expo-image';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { billsIn, goalBalance, partsLeft, perMonth, upcoming, type Period } from '@/domain/budget';
import { shortDate } from '@/domain/dates';
import type { Data, Goal } from '@/domain/types';
import { photoUri } from '@/services/photos';
import { alpha, useColors } from '@/theme';
import { BillRow } from './bill-row';
import { BillTile } from './bill-tile';
import { Icon, type IconName } from './icon';
import { PartRow } from './part-row';
import { Card, Press, Row, s, T } from './ui';

type Tab = 'Bills' | 'Subscriptions' | 'Installments' | 'Goals';
const plan = (tab: Tab) => router.navigate({ pathname: '/plan', params: { tab } });

function Group({ title, note, i, style, children }: { title: Tab; note: string; i: number; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const c = useColors();
  return (
    <Card i={i} style={style}>
      <Press scale={0.98} onPress={() => plan(title)} accessibilityLabel={`${title}, ${note}. See all`} style={[s.between, { gap: 10, paddingBottom: 4 }]}>
        <T t="title">{title}</T>
        <View style={[s.row, { gap: 6, flexShrink: 1 }]}><T t="foot" c="slateDeep" numberOfLines={1} style={{ flexShrink: 1 }}>{note}</T><Icon name="right" size={12} color={c.slateDeep} /></View>
      </Press>
      {children}
    </Card>
  );
}

/** A goal that fills up like the capsule does. */
function GoalFill({ goal: g, have, money }: { goal: Goal; have: number; money: (n: number) => string }) {
  const c = useColors();
  const share = Math.min(1, have / g.target);
  const on = share > 0.55 || !!g.photo;
  return (
    <Press onPress={() => router.push(`/goal/${g.id}`)} accessibilityLabel={`${g.name}, ${Math.floor(share * 100)} percent`} style={{ flex: 1, maxWidth: '33%', alignItems: 'center', gap: 6 }}>
      <View style={{ alignSelf: 'stretch', height: 104, borderRadius: 26, overflow: 'hidden', backgroundColor: c.tint }}>
        {g.photo && <Image source={{ uri: photoUri(g.photo) }} style={StyleSheet.absoluteFill} contentFit="cover" />}
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: `${share * 100}%`, backgroundColor: g.photo ? alpha(c.main, 0.72) : c.main }} />
        <View style={[s.center, { flex: 1 }]}>{!g.photo && <Icon name={g.icon} size={24} color={on ? '#FFFFFF' : c.main} />}</View>
        <T t="amount" center color={share > 0.22 || g.photo ? '#FFFFFF' : c.deep} style={{ paddingBottom: 12 }}>{share < 1 ? `${Math.floor(share * 100)}%` : 'Reached'}</T>
      </View>
      <View style={{ alignItems: 'center' }}><T t="footStrong" numberOfLines={1}>{g.name}</T><T t="foot" c="slateDeep" numberOfLines={1}>{money(have)}</T></View>
    </Press>
  );
}

/** Bills, subscriptions, installments and goals, each on a card of its own. The empty ones share one card. */
export function HomeGroups({ data, now, period, money, style }: { data: Data; now: Date; period: Period; money: (n: number) => string; style?: StyleProp<ViewStyle> }) {
  const { bills, goals, wallets, entries } = data;
  const hasJob = data.settings.jobs.length > 0;
  const plain = bills.filter((b) => !b.sub && !b.parts);
  const due = billsIn(plain, period).filter((b) => !b.paid);
  // With nothing left before payday, the next bills after it still show.
  const next = (due.length ? due : upcoming(plain, period, now)).slice(0, 4);
  const subs = upcoming(bills.filter((b) => b.sub), period, now);
  const parts = upcoming(bills.filter((b) => b.parts), period, now);
  const each = parts.reduce((n, x) => n + x.bill.amount, 0);
  const saved = goals.map((g) => ({ g, have: Math.max(0, goalBalance(g, wallets, entries)) })).sort((a, b) => Number(a.have >= a.g.target) - Number(b.have >= b.g.target) || b.have / b.g.target - a.have / a.g.target).slice(0, 3);
  const missing = ([
    !plain.length && ['calendar', 'Add your bills', hasJob ? 'Set them aside on payday' : 'Get a reminder before each one', '/bill'],
    !subs.length && ['repeat', 'Add a subscription', 'Netflix, Spotify and others', '/sub/choose'],
    !parts.length && ['bag', 'Add an installment', 'A phone, a motorcycle or a loan', '/part/new'],
    !goals.length && ['target', 'Start a goal', 'For one wallet or all wallets', '/goal/new'],
  ] as const).filter((x) => !!x) as [IconName, string, string, '/bill' | '/sub/choose' | '/part/new' | '/goal/new'][];
  return (
    <>
      {plain.length > 0 && (
        <Group i={5} title="Bills" style={[style, { paddingBottom: 4 }]} note={due.length ? `${money(due.reduce((n, b) => n + b.bill.amount, 0))} ${hasJob ? 'before payday' : 'left this month'}` : hasJob ? 'Nothing left before payday' : 'Nothing left this month'}>
          {next.map((b, i) => <BillRow key={b.bill.id} bill={b.bill} date={b.date} last={i === next.length - 1} money={money} />)}
        </Group>
      )}
      {subs.length > 0 && (
        <Group i={6} title="Subscriptions" style={style} note={`${money(Math.round(subs.reduce((n, x) => n + perMonth(x.bill), 0)))} a month`}>
          <View style={{ flexDirection: 'row', paddingTop: 10 }}>
            {subs.slice(0, 4).map(({ bill, date }) => (
              <Press key={bill.id} onPress={() => plan('Subscriptions')} accessibilityLabel={`${bill.name}, ${money(bill.amount)}, ${shortDate(date)}`} style={{ width: '25%', alignItems: 'center', gap: 5 }}>
                <BillTile bill={bill} size={46} />
                <View style={{ alignItems: 'center' }}><T t="footStrong" numberOfLines={1}>{money(bill.amount)}</T><T t="foot" c="slateDeep" numberOfLines={1}>{shortDate(date)}</T></View>
              </Press>
            ))}
          </View>
        </Group>
      )}
      {parts.length > 0 && (
        <Group i={7} title="Installments" style={style} note={`${money(each)} a month`}>
          <View style={{ gap: 18, paddingTop: 8 }}>{parts.slice(0, 2).map(({ bill, date }) => <PartRow key={bill.id} bill={bill} date={date} money={money} />)}</View>
          {parts.length > 2 && <T t="foot" c="slateDeep" style={{ paddingTop: 12 }}>And {parts.length - 2} more, {money(parts.reduce((n, x) => n + partsLeft(x.bill) * x.bill.amount, 0))} left to pay in all</T>}
        </Group>
      )}
      {saved.length > 0 && (
        <Group i={8} title="Goals" style={style} note={`${goals.length} ${goals.length === 1 ? 'goal' : 'goals'}`}>
          <View style={{ flexDirection: 'row', gap: 10, paddingTop: 10 }}>{saved.map(({ g, have }) => <GoalFill key={g.id} goal={g} have={have} money={money} />)}</View>
        </Group>
      )}
      {missing.length > 0 && (
        <Card i={9} pad={4} style={[style, { paddingHorizontal: 16 }]}>
          {missing.map(([icon, title, sub, to], i) => <Row key={to} icon={icon} title={title} sub={sub} chevron last={i === missing.length - 1} onPress={() => router.push(to)} />)}
        </Card>
      )}
    </>
  );
}
