import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { TextInput, View } from 'react-native';
import Animated, { FadeOut, ZoomIn } from 'react-native-reanimated';
import { Icon } from '@/components/icon';
import { IconPicker } from '@/components/icon-picker';
import { buzz, confirm, toast } from '@/components/overlays';
import { GoalWalletSheet } from '@/components/pickers';
import { Bar, Button, Card, cheer, Field, IconTile, Press, Rolling, Round, Row, s, Screen, T } from '@/components/ui';
import { goalBalance } from '@/domain/budget';
import { GOAL_ICONS } from '@/domain/catalog';
import { peso, showTyped, toNumber } from '@/domain/money';
import { ALL_WALLETS, walletLabel } from '@/domain/types';
import { photoUri, pickPhoto, removePhoto } from '@/services/photos';
import { useStore } from '@/store';
import { calm } from '@/motion';
import { alpha, TYPE, useColors } from '@/theme';

export default function GoalForm() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { goals, wallets, entries } = useStore();
  const old = goals.find((g) => g.id === id);
  const [name, setName] = useState(old?.name ?? '');
  const [icon, setIcon] = useState(old?.icon ?? GOAL_ICONS[0]);
  const [photo, setPhoto] = useState(old?.photo);
  const [target, setTarget] = useState(old ? String(old.target) : '');
  const [walletId, setWallet] = useState(old?.walletId);
  const [sheet, setSheet] = useState(false);
  const goal = toNumber(target);
  const all = walletId === ALL_WALLETS;
  const wallet = wallets.find((w) => w.id === walletId);
  const have = walletId ? Math.max(0, goalBalance({ walletId }, wallets, entries)) : 0;
  const share = goal ? Math.min(1, have / goal) : 0;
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
    if (!name.trim() || !goal) return buzz();
    if (!walletId) return setSheet(true);
    const st = useStore.getState();
    const g = { name: name.trim(), icon, target: goal, walletId, photo };
    if (old) { if (old.photo && old.photo !== photo) removePhoto(old.photo); st.updateGoal(old.id, g); router.back(); toast('Goal saved'); return; }
    const made = st.addGoal(g);
    cheer();
    router.replace(`/goal/${made}`);
    toast(`${g.name} follows ${all ? 'all your wallets' : wallet && walletLabel(wallet)}`);
  };
  const remove = async () => {
    if (!old || !(await confirm({ title: `Delete ${old.name}?`, message: 'Only the goal is deleted. The money in your wallets stays as it is.', yes: 'Delete goal', no: 'Keep it' }))) return;
    removePhoto(old.photo);
    router.dismissTo('/plan');
    setTimeout(() => { useStore.getState().removeGoal(old.id); toast(`${old.name} deleted`); }, 350);
  };
  return (
    <Screen title={old ? 'Edit goal' : 'New goal'} left="close" onLeft={close} footer={<><Button label={old ? 'Save goal' : 'Create goal'} disabled={!name.trim() || !goal} onPress={save} />{old && <Button label="Delete goal" kind="quiet" onPress={remove} />}</>}>
      <Card i={0} style={{ gap: 14 }}>
        {photo && (
          <Animated.View entering={calm(ZoomIn)} exiting={FadeOut.duration(150)} style={{ height: 120, borderRadius: 18, overflow: 'hidden' }}>
            <Image source={{ uri: photoUri(photo) }} style={{ flex: 1 }} contentFit="cover" transition={250} />
            <View style={[s.between, { position: 'absolute', left: 10, right: 10, bottom: 10 }]}><Press onPress={add} style={[s.row, { gap: 8, height: 40, borderRadius: 20, paddingHorizontal: 14, backgroundColor: '#FFFFFF' }]}><Icon name="photo" size={16} color={c.main} /><T t="subStrong" color="#232526">Change</T></Press><Round size={40} icon="close" label="Remove photo" bg="#FFFFFF" color="#232526" onPress={drop} /></View>
          </Animated.View>
        )}
        <View style={s.row}>
          <IconTile name={icon} size={58} color="#FFFFFF" bg={c.main} />
          <View style={{ flex: 1 }}><T t="foot" c="slateDeep">What are you saving for?</T><TextInput accessibilityLabel="Goal name" value={name} onChangeText={setName} maxLength={24} placeholder="ex. new phone" placeholderTextColor={c.slate} selectionColor={c.main} style={[TYPE.title, { color: c.ink, height: 38, lineHeight: undefined, paddingVertical: 0 }]} /></View>
        </View>
        {!photo && <IconPicker icons={GOAL_ICONS} value={icon} onChange={setIcon} />}
      </Card>
      {!photo && <Press scale={0.98} onPress={add} style={[s.row, { height: 58, borderRadius: 22, borderWidth: 1.5, borderStyle: 'dashed', borderColor: c.slate, paddingHorizontal: 18, backgroundColor: alpha(c.card, 0.4) }]}><Icon name="camera" size={20} color={c.main} /><T t="headline" c="deep" style={{ flex: 1 }}>Add a photo</T><T t="sub" c="slateDeep">Optional</T></Press>}
      <Card i={1} pad={2} style={{ paddingHorizontal: 16 }}>
        <Field label="Target" prefix="₱" placeholder="ex. 40,000" keyboardType="decimal-pad" maxLength={12} value={target ? showTyped(target) : ''} onChangeText={(t) => setTarget(t.replace(/[^\d.]/g, ''))} />
        <Row title="Wallet" right={all ? 'All wallets' : (wallet ? walletLabel(wallet) : 'Choose one')} chevron last onPress={() => (wallets.length ? setSheet(true) : router.push('/wallet/choose'))} />
      </Card>
      {!!walletId && (
        <Card i={0} style={{ gap: 12 }}>
          <View style={s.between}><Rolling t="large" value={peso(have)} fit={230} />{goal > 0 && <T t="title" c="deep">{Math.floor(share * 100)}%</T>}</View>
          <Bar value={share} height={28} color={c.main} bg={c.tint} />
          <View style={{ gap: 2 }}><T t="headline">{!goal ? 'Type your target above' : have < goal ? `${peso(goal - have)} to go` : 'You already have enough'}</T><T t="sub" c="slateDeep">This goal follows {all ? 'all your wallets, minus what you owe' : `the balance of ${wallet && walletLabel(wallet)}`}.</T></View>
        </Card>
      )}
      <GoalWalletSheet open={sheet} onClose={() => setSheet(false)} value={walletId} goalId={old?.id} onPick={setWallet} />
    </Screen>
  );
}
