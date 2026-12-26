import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { EntryRow } from '@/components/entry-row';
import { Icon, type IconName } from '@/components/icon';
import { confirm, toast } from '@/components/overlays';
import { InputSheet } from '@/components/pickers';
import { QrAdder } from '@/components/qr';
import { Sheet } from '@/components/sheet';
import { Card, enter, Press, Rolling, Round, Row, s, Screen, Section, T } from '@/components/ui';
import { CardKin, KIN_ROOM, WalletStrip } from '@/components/wallet-card';
import { balance, inPeriod, mainJob, periodFor, periodWord } from '@/domain/budget';
import { categoryFor } from '@/domain/catalog';
import { longDate } from '@/domain/dates';
import { walletLabel } from '@/domain/types';
import { peso, toNumber } from '@/domain/money';
import { snapshot, useMoney, useNow, useStore } from '@/store';
import { useColors } from '@/theme';

function Action({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const c = useColors();
  return <Press onPress={onPress} style={{ alignItems: 'center', gap: 8, flex: 1, maxWidth: 100 }}><View style={[s.center, { width: 56, height: 56, borderRadius: 28, backgroundColor: c.card }]}><Icon name={icon} size={23} color={c.main} /></View><T t="footStrong">{label}</T></Press>;
}

export default function WalletDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { wallets, entries, settings } = useStore();
  const { width } = useWindowDimensions();
  const now = useNow();
  const { hidden, money, toggle } = useMoney();
  const [sheet, setSheet] = useState<'fix' | 'more' | 'qr'>();
  const w = wallets.find((x) => x.id === id);
  if (!w) return <Screen title="Wallet"><T center c="slateDeep">This wallet was deleted.</T></Screen>;
  const have = balance(w, entries);
  const p = periodFor(now, mainJob(settings));
  const paidHere = settings.jobs.filter((j) => j.walletId === id);
  const mine = entries.filter((e) => e.walletId === id || e.toWalletId === id);
  const list = mine.filter((e) => inPeriod(e.date, p));
  const came = list.reduce((n, e) => n + (e.kind === 'income' || e.toWalletId === id ? e.amount : 0), 0);
  const word = periodWord(settings);
  const showQr = () => router.push({ pathname: '/wallet/qr', params: { id } });
  const remove = async () => {
    setSheet(undefined);
    const yes = await confirm({ title: `Delete ${walletLabel(w)}?`, message: `Its ${mine.length} ${mine.length === 1 ? 'entry' : 'entries'} will be deleted too. Your real ${w.provider === 'Cash' ? 'cash' : 'account'} is not touched.`, yes: 'Delete wallet', no: 'Keep it' });
    if (!yes) return;
    const before = snapshot();
    router.back();
    // The screen slides away first, so it does not turn blank on the way out.
    setTimeout(() => { useStore.getState().removeWallet(id); toast(`${walletLabel(w)} deleted`, () => useStore.getState().replace(before)); }, 350);
  };
  return (
    <Screen title={w.name} right={<View style={{ flexDirection: 'row', gap: 8 }}><Round icon={hidden ? 'eyeOff' : 'eye'} label={hidden ? 'Show amounts' : 'Hide amounts'} onPress={toggle} /><Round icon="more" label="More" onPress={() => setSheet('more')} /></View>}>
      <Animated.View entering={enter(0)}>
        <View style={{ paddingLeft: 4, minHeight: KIN_ROOM, paddingBottom: 12, justifyContent: 'flex-end', gap: 1 }}>
          <T t="sub" c="slateDeep">{w.credit ? 'You owe' : 'Balance'}</T>
          <Rolling t="large" value={peso(w.credit ? Math.abs(have) : have)} hidden={hidden} fit={width - 190} />
          <T t="foot" c="slateDeep" numberOfLines={1} style={{ maxWidth: width - 180 }}>{hidden ? 'Amounts are hidden' : came ? `${w.credit ? 'Paid' : 'Added'} ${peso(came)} this ${word}` : `Nothing ${w.credit ? 'paid' : 'added'} this ${word}`}</T>
        </View>
        <CardKin pose="wave" hidden={hidden} right={20} />
        <WalletStrip wallet={w} />
      </Animated.View>
      <Animated.View entering={enter(1)} style={{ flexDirection: 'row', justifyContent: 'space-evenly', paddingTop: 6 }}>
        {w.qr && <Action icon="qr" label="Show QR" onPress={showQr} />}
        {w.credit ? <Action icon="check" label="Pay card" onPress={() => router.push({ pathname: '/transfer', params: { to: id } })} /> : <Action icon="plus" label="Add money" onPress={() => router.push({ pathname: '/add', params: { kind: 'income', walletId: id } })} />}
        <Action icon="swap" label="Transfer" onPress={() => router.push({ pathname: '/transfer', params: { from: id } })} />
        <Action icon="pencil" label="Fix balance" onPress={() => setSheet('fix')} />
      </Animated.View>
      {!w.qr && !w.credit && w.provider !== 'Cash' && <Card i={2} pad={4} style={{ paddingHorizontal: 16 }}><Row icon="qr" title="Add your QR code" sub="Show it when someone pays you" chevron last onPress={() => setSheet('qr')} /></Card>}
      <Section i={2} title={`This ${word}`} action="See all" onAction={() => router.push({ pathname: '/history', params: { walletId: id } })}>
        <Card pad={4} style={{ paddingHorizontal: 16 }}>
          {list.length ? list.map((e, i) => <EntryRow key={e.id} entry={e} walletId={id} money={money} sub={longDate(new Date(e.date))} note={e.kind === 'transfer' ? 'Transfer' : categoryFor(e.category).name} last={i === list.length - 1} />) : <Row icon="clock" title="Nothing yet" sub="Entries from this wallet show up here" last />}
        </Card>
      </Section>
      <InputSheet open={sheet === 'fix'} onClose={() => setSheet(undefined)} money title={w.credit ? 'How much do you owe?' : 'What is the real balance?'} sub={`Capsy starts from this amount.${settings.jobs.length ? ' Your daily amount stays the same.' : ''}`} value={String(Math.abs(have))} action="Fix balance" onSave={(v) => { useStore.getState().updateWallet(id, { opening: w.opening + toNumber(v) * (w.credit ? -1 : 1) - have }); toast(`Balance is now ${peso(toNumber(v))}`); }} />
      <QrAdder open={sheet === 'qr'} onClose={() => setSheet(undefined)} onSave={(qr) => { useStore.getState().updateWallet(id, { qr }); toast('QR code saved'); }} />
      <Sheet open={sheet === 'more'} onClose={() => setSheet(undefined)} title={walletLabel(w)}>
        <View>
          <Row icon="pencil" title="Edit wallet" sub="Name, subtitle, logo, color and card digits" onPress={() => { setSheet(undefined); router.push({ pathname: '/wallet/new', params: { id } }); }} />
          {!w.credit && <Row icon="briefcase" title="Pay goes here" sub={paidHere.length ? `From ${paidHere.map((j) => j.name).join(' and ')}` : 'Choose it in Jobs and paydays'} onPress={() => { setSheet(undefined); router.push('/settings/paydays'); }}>{paidHere.length > 0 && <Icon name="check" size={18} color="#1F7A4D" />}</Row>}
          <Row icon="trash" title="Delete wallet" sub="You will be asked first" last onPress={remove} />
        </View>
      </Sheet>
    </Screen>
  );
}
