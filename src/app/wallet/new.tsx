import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { Icon } from '@/components/icon';
import { toast } from '@/components/overlays';
import { LOGOS } from '@/components/logos';
import { QrAdder } from '@/components/qr';
import { Sheet } from '@/components/sheet';
import { Slider } from '@/components/slider';
import { Button, Card, cheer, Chip, enter, Field, Press, ProviderTile, Row, s, Screen, Segmented, T, Toggle } from '@/components/ui';
import { Glow, WalletCard } from '@/components/wallet-card';
import { balance } from '@/domain/budget';
import { isOwn, providerFor } from '@/domain/catalog';
import { showTyped, toNumber } from '@/domain/money';
import type { WalletType } from '@/domain/types';
import { askBank } from '@/services/pick-bank';
import { pickPhoto, removePhoto } from '@/services/photos';
import { useStore } from '@/store';
import { SPRING } from '@/motion';
import { hsl, onColor, useColors, WALLET_COLORS } from '@/theme';

const PURPOSES = ['Shopping', 'Travel', 'Savings', 'Bills', 'Food', 'Emergency', 'Payroll'];
function Swatch({ color, on, name, onPress }: { color: string; on: boolean; name: string; onPress: () => void }) {
  const c = useColors();
  const ring = useAnimatedStyle(() => ({ opacity: withSpring(on ? 1 : 0, SPRING), transform: [{ scale: withSpring(on ? 1 : 0.9, SPRING) }] }));
  const tick = useAnimatedStyle(() => ({ transform: [{ scale: withSpring(on ? 1 : 0, SPRING) }] }));
  return (
    <Press onPress={onPress} accessibilityLabel={name} accessibilityState={{ selected: on }} style={{ width: '22%', flexGrow: 1, height: 54, padding: 5 }}>
      <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: 18, borderWidth: 2, borderColor: c.main }, ring]} />
      <View style={[s.center, { flex: 1 }]}><Glow color={color} radius={13} /><Animated.View style={tick}><Icon name="check" size={20} color={onColor(color)} /></Animated.View></View>
    </Press>
  );
}

export default function NewWallet() {
  const c = useColors();
  const p = useLocalSearchParams<{ provider?: string; id?: string; credit?: string; other?: string; type?: string }>();
  const { wallets, entries, settings } = useStore();
  const old = wallets.find((w) => w.id === p.id);
  const [own, setOwn] = useState(old?.provider ?? p.provider ?? '');
  const [bank, setBank] = useState(old?.provider ?? p.provider ?? 'Cash');
  const [other, setOther] = useState(old ? isOwn(old.provider) : p.other === '1');
  const provider = other ? (own.trim() ? providerFor(own.trim()).name : 'My wallet') : bank;
  const cash = provider === 'Cash';
  const known = providerFor(provider);
  const [type, setType] = useState<WalletType>((old ? old.credit : p.credit === '1') ? 'Bank' : (old?.type ?? ((p.type as WalletType) || known.type)));
  const [name, setName] = useState(old && old.name !== old.provider ? old.name : '');
  const [purpose, setPurpose] = useState(old?.sub ?? '');
  const [last4, setLast4] = useState(old?.last4 ?? '');
  const [card, setCredit] = useState(old?.credit ?? p.credit === '1');
  // Only a bank gives credit cards, so choosing another type turns it off.
  const credit = card && type === 'Bank';
  const [dueDay, setDueDay] = useState(old?.dueDay ? String(old.dueDay) : '');
  const [amount, setAmount] = useState(old ? String(Math.abs(balance(old, entries))) : '');
  const [qr, setQr] = useState(old?.qr);
  const [logo, setLogo] = useState(old?.logo);
  const [sheet, setSheet] = useState<'qr' | 'logo'>();
  const [touched, setTouched] = useState(false);
  const [color, setColor] = useState(old?.color ?? known.card);
  const [custom, setCustom] = useState(false);
  const [hue, setHue] = useState(0.9);
  const [shade, setShade] = useState(0.55);
  const mine = hsl(hue * 359, 0.72, 0.86 - shade * 0.74);
  const paint = custom ? mine : color;
  const value = toNumber(amount) * (credit ? -1 : 1);
  const presets = [{ name: known.name, color: known.card }, ...WALLET_COLORS.filter((x) => x.color !== known.card)].slice(0, 8);
  const shownName = name.trim() || provider;
  const shownSub = purpose.trim() || (credit ? 'Credit card' : '');

  const swap = (next?: string) => { if (logo && logo !== old?.logo) removePhoto(logo); setLogo(next); };
  const pick = async () => {
    setSheet(undefined);
    try { const p = await pickPhoto([1, 1]); if (p) swap(p); } catch { toast('That picture could not be added'); }
  };
  const changeBank = async () => {
    const next = await askBank(provider, credit);
    if (!next) return;
    const to = providerFor(next.name || 'My wallet');
    setOther(next.own);
    if (next.own) setOwn(next.name);
    else { setBank(next.name); setType(credit ? 'Bank' : to.type); }
    // A color the person chose stays. The color of the old bank does not.
    if (color === known.card) setColor(to.card);
    // The code pays into the old account, so it can't stay on another bank.
    if (to.name !== provider) setQr(to.name === old?.provider ? old.qr : undefined);
  };
  const save = () => {
    if (old?.logo && old.logo !== logo) removePhoto(old.logo);
    const st = useStore.getState();
    const due = Math.min(31, Math.max(0, Number(dueDay) || 0)) || undefined;
    const fields = { provider, name: shownName, sub: shownSub, type, color, last4: (!cash && last4) || undefined, credit: credit || undefined, dueDay: credit ? due : undefined, qr: credit || cash ? undefined : qr, logo };
    if (old) {
      st.updateWallet(old.id, { ...fields, ...((touched || credit !== !!old.credit) && { opening: old.opening + value - balance(old, entries) }) });
      router.back();
      toast('Wallet saved');
      return;
    }
    const id = st.addWallet({ ...fields, opening: value });
    // A job without a wallet had nowhere to put its pay, so it gets the first one.
    if (settings.onboarded && !credit && settings.jobs.some((j) => !j.walletId)) st.set({ jobs: settings.jobs.map((j) => ({ ...j, walletId: j.walletId ?? id })) });
    cheer();
    router.dismissTo(settings.onboarded ? '/wallets' : '/onboarding');
    if (settings.onboarded) toast(`${shownName} is added`);
  };
  return (
    <Screen title={old ? 'Edit wallet' : credit ? 'New credit card' : 'New wallet'} left="close" footer={<Button label={old ? 'Save wallet' : credit ? 'Add credit card' : 'Create wallet'} disabled={other && !own.trim()} onPress={save} />}>
      <Animated.View entering={enter(0)}><WalletCard wallet={{ provider, name: shownName, sub: shownSub || (old ? '' : 'Subtitle'), last4: cash ? undefined : last4, color: paint, credit, logo, qr: credit || cash ? undefined : qr }} balance={value} /></Animated.View>
      {old && (
        <Card i={1} pad={2} style={{ paddingHorizontal: 16 }}>
          <Row tile={<ProviderTile provider={provider} />} title={provider} sub={known.note} right="Change" rightColor={c.deep} chevron last onPress={changeBank} />
        </Card>
      )}
      {!!old?.qr && !qr && !credit && <T t="foot" c="slateDeep" style={{ paddingHorizontal: 4 }}>{`The QR code will be removed when you save, because it belongs to your ${old.provider} account.`}</T>}
      <Animated.View entering={enter(1)}><Segmented<WalletType> items={[{ value: 'Bank', label: 'Bank' }, { value: 'E-bank', label: 'E-bank' }, { value: 'Personal', label: 'Personal' }]} value={type} onChange={setType} /></Animated.View>
      <Card i={2} pad={2} style={{ paddingHorizontal: 16 }}>
        {other && <Field label="Bank or place" placeholder="ex. Pag-IBIG" value={own} onChangeText={setOwn} maxLength={20} />}
        {(!other || !!old) && <Field label="Name" placeholder={`ex. ${provider}`} value={name} onChangeText={setName} maxLength={24} />}
        <Field label="Subtitle" placeholder={credit ? 'ex. credit card' : 'ex. travel'} value={purpose} onChangeText={setPurpose} maxLength={24} last />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ marginHorizontal: -16, flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 12, gap: 6 }}>{PURPOSES.map((x) => <Chip key={x} small bg={c.page} label={x} on={purpose.trim().toLowerCase() === x.toLowerCase()} onPress={() => setPurpose(purpose === x ? '' : x)} />)}</ScrollView>
        <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: c.line }} />
        <Field label={credit ? 'You owe now' : old ? 'Balance' : 'Starting balance'} prefix="₱" placeholder="ex. 5,000" keyboardType="decimal-pad" maxLength={13} value={amount ? showTyped(amount.replace(/,/g, '')) : ''} onChangeText={(t) => { setTouched(true); setAmount(t.replace(/[^\d.]/g, '')); }} last={cash} />
        {!cash && <Field label="Last 4 digits" placeholder="ex. 1234" keyboardType="number-pad" maxLength={4} value={last4} onChangeText={(t) => setLast4(t.replace(/\D/g, ''))} />}
        {type === 'Bank' && <Row title="Credit card" sub="Counts as money you owe" last={!credit && cash}><Toggle label="Credit card" value={credit} onChange={setCredit} /></Row>}
        {type === 'Bank' && credit && <Field label="Due day each month" placeholder="ex. 6" keyboardType="number-pad" maxLength={2} value={dueDay} onChangeText={(t) => setDueDay(t.replace(/\D/g, ''))} />}
        {!cash && !credit && <Row title="QR code" right={qr ? 'Added' : undefined} hint="Optional" chevron onPress={() => setSheet('qr')} />}
        {!cash && <Row title="Logo" right={logo ? 'Your picture' : LOGOS[known.name] ? provider : 'Optional'} chevron last onPress={() => (logo ? setSheet('logo') : pick())} />}
      </Card>
      <Card i={3} style={{ gap: 12 }}>
        <View style={s.between}><T t="headline">Card color</T><T t="sub" c="slateDeep">{presets.find((x) => x.color === color)?.name ?? 'Custom'}</T></View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{presets.map((x) => <Swatch key={x.name} {...x} on={x.color === color} onPress={() => setColor(x.color)} />)}</View>
        <Press scale={0.98} onPress={() => setCustom(true)} style={[s.row, { height: 44 }]}><Icon name="dropper" size={20} color={c.main} /><T style={{ flex: 1 }}>Custom color</T><Icon name="right" size={14} color={c.slate} /></Press>
      </Card>
      <QrAdder open={sheet === 'qr'} onClose={() => setSheet(undefined)} onSave={setQr} />
      <Sheet open={sheet === 'logo'} onClose={() => setSheet(undefined)} title="Wallet logo">
        <View>
          <Row icon="photo" title="Choose another picture" sub="A square one looks best" onPress={pick} />
          <Row icon="trash" title="Remove your picture" sub={LOGOS[known.name] ? `Go back to the ${provider} logo` : 'Go back to the letter'} last onPress={() => { setSheet(undefined); swap(undefined); }} />
        </View>
      </Sheet>
      <Sheet open={custom} onClose={() => setCustom(false)} title="Custom color" sub="The card fades from your color to white.">
        <View style={{ height: 84 }}><Glow color={mine} radius={22} /><View style={[s.between, { flex: 1, paddingHorizontal: 18 }]}><T t="headline" color={onColor(mine)}>Your color</T><T t="footStrong" color={onColor(mine)}>{mine}</T></View></View>
        <Slider label="Hue" value={hue} onChange={setHue} thumb={hsl(hue * 359, 0.85, 0.5)} colors={['#E62020', '#E6D020', '#30C030', '#20D0D0', '#2030E0', '#D020D0', '#E62020']} />
        <Slider label="Shade" value={shade} onChange={setShade} thumb={mine} colors={[hsl(hue * 359, 0.72, 0.86), hsl(hue * 359, 0.72, 0.49), hsl(hue * 359, 0.72, 0.12)]} />
        <Button label="Use this color" onPress={() => { setColor(mine); setCustom(false); }} />
      </Sheet>
    </Screen>
  );
}
