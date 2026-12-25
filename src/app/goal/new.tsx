import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { TextInput, View } from 'react-native';
import Animated, { FadeOut, ZoomIn } from 'react-native-reanimated';
import { Capsules } from '@/components/goal-capsules';
import { Icon } from '@/components/icon';
import { IconPicker } from '@/components/icon-picker';
import { buzz, confirm, toast } from '@/components/overlays';
import { InputSheet, WalletSheet } from '@/components/pickers';
import { Button, Card, cheer, Field, IconTile, layout, Press, Rolling, Round, Row, s, Screen, T } from '@/components/ui';
import { goalDates, paydaysLeft, saved } from '@/domain/budget';
import { GOAL_ICONS } from '@/domain/catalog';
import { MONTHS } from '@/domain/dates';
import { peso, showTyped, toNumber } from '@/domain/money';
import { photoUri, pickPhoto, removePhoto } from '@/services/photos';
import { useNow, useStore, useSummary } from '@/store';
import { alpha, TYPE, useColors } from '@/theme';

export default function GoalForm() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { goals, wallets, settings, entries } = useStore();
  const now = useNow();
  const sum = useSummary();
  const old = goals.find((g) => g.id === id);
  const [name, setName] = useState(old?.name ?? '');
  const [icon, setIcon] = useState(old?.icon ?? GOAL_ICONS[0]);
  const [photo, setPhoto] = useState(old?.photo);
  const [target, setTarget] = useState(old ? String(old.target) : '');
  const [each, setEach] = useState(old?.each ?? 1000);
  const [walletId, setWallet] = useState(old?.walletId ?? settings.payWalletId ?? wallets[0]?.id);
  const [sheet, setSheet] = useState<'wallet' | 'each'>();
  const goal = { id: old?.id ?? 'new', name, icon, target: toNumber(target), each, walletId: walletId ?? '', createdAt: '' };
  const have = old ? saved(old, entries) : 0;
  const left = paydaysLeft(goal, have);
  const dates = goalDates(goal, have, now, settings);
  const last = dates[dates.length - 1];
  const free = Math.max(0, settings.takeHome - sum.bills - goals.reduce((n, g) => (g.id === old?.id ? n : n + g.each), 0));
  const days = sum.period.days;
  const by = each < 1000 ? 100 : 500;
  const add = async () => {
    try {
      const next = await pickPhoto();
      if (!next) return;
      if (photo && photo !== old?.photo) removePhoto(photo);
      setPhoto(next);
    } catch { toast('That photo could not be added'); }
  };
  const drop = () => { if (photo !== old?.photo) removePhoto(photo); setPhoto(undefined); };
  const close = () => { if (photo !== old?.photo) removePhoto(photo); router.back(); };
  const save = () => {
    if (!name.trim() || !goal.target || !walletId) return buzz();
    const st = useStore.getState();
    const g = { name: name.trim(), icon, target: goal.target, each, walletId, photo };
    if (old) { if (old.photo && old.photo !== photo) removePhoto(old.photo); st.updateGoal(old.id, g); router.back(); toast('Goal saved'); return; }
    const made = st.addGoal(g);
    cheer();
    router.replace(`/goal/${made}`);
    toast(`${g.name} starts on your next payday`);
  };
  const remove = async () => {
    if (!old || !(await confirm({ title: `Delete ${old.name}?`, message: have ? `The ${peso(have)} you saved goes back to its wallet in Capsy.` : 'Nothing has been saved in it yet.', yes: 'Delete goal', no: 'Keep it' }))) return;
    removePhoto(old.photo);
    router.dismissTo('/plan');
    setTimeout(() => { useStore.getState().removeGoal(old.id); toast(`${old.name} deleted`); }, 350);
  };
  return (
    <Screen title={old ? 'Edit goal' : 'New goal'} left="close" onLeft={close} footer={<><Button label={old ? 'Save goal' : 'Create goal'} disabled={!name.trim() || !goal.target || !walletId} onPress={save} />{old && <Button label="Delete goal" kind="quiet" onPress={remove} />}</>}>
      <Card i={0} style={{ gap: 14 }}>
        {photo && (
          <Animated.View entering={ZoomIn.springify().damping(17)} exiting={FadeOut.duration(150)} style={{ height: 120, borderRadius: 18, overflow: 'hidden' }}>
            <Image source={{ uri: photoUri(photo) }} style={{ flex: 1 }} contentFit="cover" transition={250} />
            <View style={[s.between, { position: 'absolute', left: 10, right: 10, bottom: 10 }]}><Press onPress={add} style={[s.row, { gap: 8, height: 40, borderRadius: 20, paddingHorizontal: 14, backgroundColor: '#FFFFFF' }]}><Icon name="photo" size={16} color={c.main} /><T t="subStrong" color="#232526">Change</T></Press><Round size={40} icon="close" label="Remove photo" bg="#FFFFFF" color="#232526" onPress={drop} /></View>
          </Animated.View>
        )}
        <View style={s.row}>
          <IconTile name={icon} size={58} color="#FFFFFF" bg={c.main} />
          <View style={{ flex: 1 }}><T t="foot" c="slateDeep">What are you saving for?</T><TextInput accessibilityLabel="Goal name" value={name} onChangeText={setName} maxLength={24} placeholder="New phone" placeholderTextColor={c.slate} selectionColor={c.main} style={[TYPE.title, { color: c.ink, height: 38, lineHeight: undefined, paddingVertical: 0 }]} /></View>
        </View>
        {!photo && <IconPicker icons={GOAL_ICONS} value={icon} onChange={setIcon} />}
      </Card>
      {!photo && <Press scale={0.98} onPress={add} style={[s.row, { height: 58, borderRadius: 22, borderWidth: 1.5, borderStyle: 'dashed', borderColor: c.slate, paddingHorizontal: 18, backgroundColor: alpha(c.card, 0.4) }]}><Icon name="camera" size={20} color={c.main} /><T t="headline" c="deep" style={{ flex: 1 }}>Add a photo</T><T t="sub" c="slateDeep">Optional</T></Press>}
      <Card i={1} pad={2} style={{ paddingHorizontal: 16 }}>
        <Field label="Target" prefix="₱" placeholder="₱0" keyboardType="decimal-pad" maxLength={12} value={target ? showTyped(target) : ''} onChangeText={(t) => setTarget(t.replace(/[^\d.]/g, ''))} />
        <Row title="Save from" right={wallets.find((w) => w.id === walletId)?.name ?? 'Add a wallet'} chevron last onPress={() => (wallets.length ? setSheet('wallet') : router.push('/wallet/choose'))} />
      </Card>
      <Card i={2} style={{ gap: 14 }}>
        <View style={s.between}>
          <Round icon="minus" label="Less" color={c.main} bg={c.tint} onPress={() => setEach(Math.max(100, each - (each <= 1000 ? 100 : 500)))} />
          <Press onPress={() => setSheet('each')} accessibilityLabel="Type the amount" style={{ alignItems: 'center' }}><Rolling t="large" value={peso(each)} fit={190} /><T t="sub" c="slateDeep">each payday</T></Press>
          <Round icon="plus" label="More" color={c.main} bg={c.tint} onPress={() => setEach(each + by)} />
        </View>
        {left > 0 && (
          <Animated.View layout={layout} style={{ gap: 12 }}>
            {left <= 24 && <Capsules height={68} perRow={left <= 8 ? 8 : left <= 12 ? left : 8} items={dates.map((date, i) => ({ date, state: i === dates.length - 1 ? 'last' : 'later' }))} />}
            <View style={{ gap: 2 }}>
              <T t="headline">Ready by {MONTHS[last.getMonth()]} {last.getDate()}{last.getFullYear() !== now.getFullYear() && left > 24 ? `, ${last.getFullYear()}` : ''}, in {left} {left === 1 ? 'payday' : 'paydays'}</T>
              {settings.takeHome > 0 && <T t="sub" c={each > free ? 'over' : 'slateDeep'}>{each > free ? 'This is more than you have left after bills.' : `Your daily amount goes from ${peso(Math.floor(free / days))} to ${peso(Math.floor((free - each) / days))}.`}</T>}
            </View>
          </Animated.View>
        )}
      </Card>
      <WalletSheet open={sheet === 'wallet'} onClose={() => setSheet(undefined)} value={walletId} onPick={setWallet} title="Save from" />
      <InputSheet open={sheet === 'each'} onClose={() => setSheet(undefined)} money title="How much each payday?" value={String(each)} onSave={(v) => toNumber(v) >= 1 && setEach(toNumber(v))} />
    </Screen>
  );
}
