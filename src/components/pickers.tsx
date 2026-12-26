import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { addDays, dayKey, fromKey, lastDayOfMonth, MONTHS } from '@/domain/dates';
import { balance, totals } from '@/domain/budget';
import { peso } from '@/domain/money';
import { ALL_WALLETS, walletLabel } from '@/domain/types';
import { useNow, useStore } from '@/store';
import { TYPE, useColors } from '@/theme';
import { Icon } from './icon';
import { Sheet } from './sheet';
import { Button, IconTile, Press, ProviderTile, Round, Row, s, T, tap } from './ui';

export function WalletSheet({ open, onClose, value, onPick, title = 'Choose a wallet', hide, none }: { open: boolean; onClose: () => void; value?: string; onPick: (id: string) => void; title?: string; hide?: string; /** Offers going without a wallet, which picks an empty id. */ none?: string }) {
  const c = useColors();
  const wallets = useStore((x) => x.wallets).filter((w) => w.id !== hide);
  const entries = useStore((x) => x.entries);
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false}>
        {!!none && (
          <Row icon="close" title="No wallet" sub={none} last={!wallets.length} onPress={() => { onPick(''); onClose(); }}>
            <View style={{ width: 20 }}>{!value && <Icon name="check" size={18} color={c.main} />}</View>
          </Row>
        )}
        {wallets.map((w, i) => (
          <Row key={w.id} tile={<ProviderTile provider={w.provider} logo={w.logo} />} title={w.name} sub={w.sub || w.type} right={peso(balance(w, entries))} last={i === wallets.length - 1} onPress={() => { onPick(w.id); onClose(); }}>
            <View style={{ width: 20 }}>{w.id === value && <Icon name="check" size={18} color={c.main} />}</View>
          </Row>
        ))}
      </ScrollView>
    </Sheet>
  );
}

export function DateSheet({ open, onClose, value, onPick }: { open: boolean; onClose: () => void; value: string; onPick: (key: string) => void }) {
  const c = useColors();
  const now = useNow();
  const [back, setBack] = useState(0);
  const month = new Date(now.getFullYear(), now.getMonth() - back, 1);
  const cells = Array.from({ length: month.getDay() + new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate() }, (_, i) => (i < month.getDay() ? null : addDays(month, i - month.getDay())));
  return (
    <Sheet open={open} onClose={onClose}>
      <View style={s.between}>
        <Round icon="left" label="Month before" bg={c.page} onPress={() => setBack(back + 1)} />
        <T t="title">{MONTHS[month.getMonth()]} {month.getFullYear()}</T>
        <View style={{ opacity: back ? 1 : 0.3 }}><Round icon="right" label="Month after" bg={c.page} onPress={() => setBack(Math.max(0, back - 1))} /></View>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', minHeight: 280, alignContent: 'flex-start' }}>
        {[...'SMTWTFS'].map((d, i) => <View key={i} style={[s.center, { width: `${100 / 7}%`, height: 30 }]}><T t="footStrong" c="slateDeep">{d}</T></View>)}
        {cells.map((d, i) => {
          const on = !!d && dayKey(d) === value;
          return d ? (
            <Press key={i} disabled={d > now} accessibilityLabel={dayKey(d)} onPress={() => { onPick(dayKey(d)); onClose(); }} style={[s.center, { width: `${100 / 7}%`, height: 44 }]}>
              <View style={[s.center, { width: 40, height: 40, borderRadius: 20, backgroundColor: on ? c.main : 'transparent' }]}><T t={on ? 'headline' : 'body'} color={on ? '#FFFFFF' : d > now ? c.line : c.ink} allowFontScaling={false}>{d.getDate()}</T></View>
            </Press>
          ) : <View key={i} style={{ width: `${100 / 7}%`, height: 44 }} />;
        })}
      </View>
    </Sheet>
  );
}

/** One line of text or one amount, in a sheet. */
export function InputSheet({ open, onClose, title, sub, value, onSave, placeholder, money, number, action = 'Done', max = 40 }: { open: boolean; onClose: () => void; title: string; sub?: string; value: string; onSave: (v: string) => unknown; placeholder?: string; money?: boolean; number?: boolean; action?: string; max?: number }) {
  return <Sheet open={open} onClose={onClose} title={title} sub={sub}><Input key={String(open)} {...{ value, onSave, onClose, placeholder, money, number, action, max, title }} /></Sheet>;
}
function Input({ value, onSave, onClose, placeholder, money, number, action, max, title }: { value: string; onSave: (v: string) => unknown; onClose: () => void; placeholder?: string; money?: boolean; number?: boolean; action: string; max: number; title: string }) {
  const c = useColors();
  const [text, setText] = useState(value);
  // Returning true from onSave keeps the sheet open for another step.
  const done = () => { if (onSave(text.trim()) !== true) onClose(); };
  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', borderRadius: 20, borderWidth: 2, borderColor: c.main, paddingHorizontal: 18, height: 60 }}>
        {money && <T t="title">₱</T>}
        <TextInput autoFocus accessibilityLabel={title} value={text} onChangeText={setText} maxLength={money ? 12 : max} placeholder={placeholder} placeholderTextColor={c.slate} selectionColor={c.main} keyboardType={money ? 'decimal-pad' : number ? 'number-pad' : 'default'} returnKeyType="done" onSubmitEditing={done} style={[TYPE.title, { flex: 1, height: 54, lineHeight: undefined, paddingVertical: 0, color: c.ink }]} />
      </View>
      <Button label={action} onPress={done} />
    </>
  );
}

/** Asks which wallet a goal follows. */
export function GoalWalletSheet({ open, onClose, value, onPick, goalId }: { open: boolean; onClose: () => void; value?: string; onPick: (id: string) => void; goalId?: string }) {
  return <Sheet open={open} onClose={onClose} title="Which wallet is this goal in?" sub="Your progress follows its balance."><GoalWallets key={String(open)} {...{ onClose, value, onPick, goalId }} /></Sheet>;
}
function GoalWallets({ onClose, value, onPick, goalId }: { onClose: () => void; value?: string; onPick: (id: string) => void; goalId?: string }) {
  const c = useColors();
  const { wallets, entries, goals } = useStore();
  const [id, setId] = useState(value);
  const mine = wallets.filter((w) => !w.credit);
  const row = (key: string, tile: ReactNode, title: string, sub: string, amount: number, last?: boolean) => (
    <Row key={key} tile={tile} title={title} sub={sub} right={peso(amount)} last={last} onPress={() => setId(key)}>
      <View accessibilityLabel={id === key ? 'Chosen' : undefined} style={[s.center, { width: 24, height: 24, borderRadius: 12, borderWidth: id === key ? 0 : 2, borderColor: c.line, backgroundColor: id === key ? c.main : 'transparent' }]}>{id === key && <Icon name="check" size={13} color="#FFFFFF" />}</View>
    </Row>
  );
  return (
    <>
      <ScrollView style={{ maxHeight: 360 }} showsVerticalScrollIndicator={false}>
        {row(ALL_WALLETS, <IconTile name="stack" color="#FFFFFF" bg={c.tile} />, 'All wallets', 'Minus what you owe', totals(wallets, entries).net, !mine.length)}
        {mine.map((w, i) => {
          const used = goals.filter((g) => g.walletId === w.id && g.id !== goalId).map((g) => g.name);
          return row(w.id, <ProviderTile provider={w.provider} logo={w.logo} />, walletLabel(w), used.length ? `Also used by ${used.join(' and ')}` : w.provider === 'Cash' ? 'On hand' : `${w.provider}${w.last4 ? ` •••• ${w.last4}` : ''}`, balance(w, entries), i === mine.length - 1);
        })}
      </ScrollView>
      <Button label={id === ALL_WALLETS ? 'Use all wallets' : 'Use this wallet'} disabled={!id} onPress={() => { onPick(id!); onClose(); }} />
    </>
  );
}

const STEP = 44;
function Wheel({ items, at, onChange, label }: { items: string[]; at: number; onChange: (i: number) => void; label: string }) {
  const c = useColors();
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const seen = useRef(at);
  const settle = (y: number) => {
    const i = Math.max(0, Math.min(items.length - 1, Math.round(y / STEP)));
    if (i !== seen.current) { seen.current = i; tap(); onChange(i); }
  };
  // The list is only moved from here when the value changed somewhere else, such as a shorter month.
  useEffect(() => { if (at !== seen.current) { seen.current = at; list.current?.scrollTo({ y: at * STEP, animated: true }); } }, [at]);
  return (
    <ScrollView ref={list} nestedScrollEnabled accessibilityLabel={label} accessibilityValue={{ text: items[at] }} style={{ flex: 1, height: STEP * 5 }} contentOffset={{ x: 0, y: at * STEP }} onLayout={() => list.current?.scrollTo({ y: at * STEP, animated: false })} contentContainerStyle={{ paddingVertical: STEP * 2 }} showsVerticalScrollIndicator={false} snapToInterval={STEP} decelerationRate="fast" scrollEventThrottle={32} onScroll={(e) => settle(e.nativeEvent.contentOffset.y)}>
      {items.map((text, i) => {
        const far = Math.abs(i - at);
        return <Press key={text} silent scale={1} onPress={() => list.current?.scrollTo({ y: i * STEP, animated: true })} style={[s.center, { height: STEP }]}><T t={far ? 'body' : 'title'} color={far ? c.slateDeep : c.ink} style={{ opacity: far > 1 ? 0.45 : 1 }} allowFontScaling={false}>{text}</T></Press>;
      })}
    </ScrollView>
  );
}
/** Month, day and year wheels, for dates that can be years back. */
export function WheelSheet({ open, onClose, title, sub, value, onPick }: { open: boolean; onClose: () => void; title: string; sub?: string; value?: string; onPick: (key: string) => void }) {
  return <Sheet open={open} onClose={onClose} title={title} sub={sub}><Wheels key={String(open)} {...{ onClose, value, onPick }} /></Sheet>;
}
function Wheels({ onClose, value, onPick }: { onClose: () => void; value?: string; onPick: (key: string) => void }) {
  const c = useColors();
  const now = useNow();
  const [d, setD] = useState(() => { const v = value ? fromKey(value) : now; return { y: v.getFullYear(), m: v.getMonth(), d: v.getDate() }; });
  const first = now.getFullYear() - 60;
  const years = Array.from({ length: 62 }, (_, i) => String(first + i));
  const days = Array.from({ length: lastDayOfMonth(d.y, d.m) }, (_, i) => String(i + 1));
  const change = (patch: Partial<typeof d>) => setD((old) => { const next = { ...old, ...patch }; return { ...next, d: Math.min(next.d, lastDayOfMonth(next.y, next.m)) }; });
  return (
    <>
      <View style={{ flexDirection: 'row' }}>
        <View style={{ position: 'absolute', left: 0, right: 0, top: STEP * 2, height: STEP, borderRadius: 14, backgroundColor: c.tint }} />
        <Wheel label="Month" items={MONTHS} at={d.m} onChange={(m) => change({ m })} />
        <Wheel label="Day" items={days} at={d.d - 1} onChange={(i) => change({ d: i + 1 })} />
        <Wheel label="Year" items={years} at={d.y - first} onChange={(i) => change({ y: first + i })} />
      </View>
      <Button label="Done" onPress={() => { onPick(dayKey(new Date(d.y, d.m, d.d))); onClose(); }} />
    </>
  );
}
