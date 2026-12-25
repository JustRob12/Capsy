import { useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { addDays, dayKey, MONTHS } from '@/domain/dates';
import { balance } from '@/domain/budget';
import { peso } from '@/domain/money';
import { useNow, useStore } from '@/store';
import { TYPE, useColors } from '@/theme';
import { Icon } from './icon';
import { Sheet } from './sheet';
import { Button, Press, ProviderTile, Round, Row, s, T } from './ui';

export function WalletSheet({ open, onClose, value, onPick, title = 'Choose a wallet', hide }: { open: boolean; onClose: () => void; value?: string; onPick: (id: string) => void; title?: string; hide?: string }) {
  const c = useColors();
  const wallets = useStore((x) => x.wallets).filter((w) => w.id !== hide);
  const entries = useStore((x) => x.entries);
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false}>
        {wallets.map((w, i) => (
          <Row key={w.id} tile={<ProviderTile provider={w.provider} />} title={w.name} sub={w.provider} right={peso(balance(w, entries))} last={i === wallets.length - 1} onPress={() => { onPick(w.id); onClose(); }}>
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
export function InputSheet({ open, onClose, title, sub, value, onSave, placeholder, money, action = 'Done', max = 40 }: { open: boolean; onClose: () => void; title: string; sub?: string; value: string; onSave: (v: string) => unknown; placeholder?: string; money?: boolean; action?: string; max?: number }) {
  return <Sheet open={open} onClose={onClose} title={title} sub={sub}><Input key={String(open)} {...{ value, onSave, onClose, placeholder, money, action, max, title }} /></Sheet>;
}
function Input({ value, onSave, onClose, placeholder, money, action, max, title }: { value: string; onSave: (v: string) => unknown; onClose: () => void; placeholder?: string; money?: boolean; action: string; max: number; title: string }) {
  const c = useColors();
  const [text, setText] = useState(value);
  // Returning true from onSave keeps the sheet open for another step.
  const done = () => { if (onSave(text.trim()) !== true) onClose(); };
  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', borderRadius: 20, borderWidth: 2, borderColor: c.main, paddingHorizontal: 18, height: 60 }}>
        {money && <T t="title">₱</T>}
        <TextInput autoFocus accessibilityLabel={title} value={text} onChangeText={setText} maxLength={money ? 12 : max} placeholder={placeholder} placeholderTextColor={c.slate} selectionColor={c.main} keyboardType={money ? 'decimal-pad' : 'default'} returnKeyType="done" onSubmitEditing={done} style={[TYPE.title, { flex: 1, height: 54, lineHeight: undefined, paddingVertical: 0, color: c.ink }]} />
      </View>
      <Button label={action} onPress={done} />
    </>
  );
}
