import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { IconPicker } from '@/components/icon-picker';
import { confirm, toast } from '@/components/overlays';
import { WalletSheet } from '@/components/pickers';
import { Button, Card, cheer, Field, IconTile, Row, s, Screen, T } from '@/components/ui';
import { INCOME_ICONS, INCOMES } from '@/domain/catalog';
import { showTyped, toNumber } from '@/domain/money';
import { labelOf } from '@/domain/types';
import { newId, useStore } from '@/store';
import { TYPE, useColors } from '@/theme';

export default function IncomeForm() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const wallets = useStore((x) => x.wallets);
  const list = useStore((x) => x.settings.incomePresets);
  const old = list.find((p) => p.id === id);
  const [name, setName] = useState(old?.name ?? '');
  const [icon, setIcon] = useState(old?.icon ?? INCOME_ICONS[0]);
  const [amount, setAmount] = useState(old?.amount ? String(old.amount) : '');
  const [walletId, setWallet] = useState(wallets.find((w) => w.id === old?.walletId)?.id ?? '');
  const [pick, setPick] = useState(false);
  const title = name.trim();
  const taken = [...INCOMES, ...list.filter((p) => !p.gone)].some((p) => p.id !== old?.id && p.name.toLowerCase() === title.toLowerCase());
  const keep = (p: (typeof list)[number]) => useStore.getState().set({ incomePresets: old ? list.map((x) => (x.id === p.id ? p : x)) : [...list, p] });
  const save = () => {
    keep({ id: old?.id ?? `in-${newId()}`, name: title, icon, amount: toNumber(amount) || undefined, walletId: walletId || undefined });
    cheer();
    router.back();
    toast(old ? 'Preset saved' : `${title} is in your income presets`);
  };
  const remove = async () => {
    if (!old || !(await confirm({ title: `Delete ${old.name}?`, message: 'Income you already logged keeps its name.', yes: 'Delete preset', no: 'Keep it' }))) return;
    // Old entries still need its name and icon.
    keep({ ...old, gone: true });
    router.back();
    toast(`${old.name} is deleted`);
  };
  return (
    <Screen title={old ? 'Edit income preset' : 'New income preset'} footer={<><Button label="Save preset" disabled={!title || taken} onPress={save} />{old && <Button label="Delete preset" kind="quiet" onPress={remove} />}</>}>
      <Card i={0} style={{ gap: 14 }}>
        <View style={s.row}>
          <IconTile name={icon} size={50} color="#FFFFFF" bg={c.main} />
          <View style={{ flex: 1 }}><T t="foot" c={taken ? 'over' : 'slateDeep'}>{taken ? 'You already have this one' : 'Preset name'}</T><TextInput autoFocus={!old} accessibilityLabel="Preset name" value={name} onChangeText={setName} maxLength={18} placeholder="ex. tutoring" placeholderTextColor={c.slate} selectionColor={c.main} style={[TYPE.title, { color: c.ink, height: 34, lineHeight: undefined, paddingVertical: 0 }]} /></View>
        </View>
        <IconPicker row icons={INCOME_ICONS} value={icon} onChange={setIcon} />
      </Card>
      <Card i={1} pad={2} style={{ paddingHorizontal: 16 }}>
        <Field label="Usual amount" prefix="₱" placeholder="Optional" keyboardType="decimal-pad" maxLength={11} value={amount ? showTyped(amount) : ''} onChangeText={(t) => setAmount(t.replace(/[^\d.]/g, ''))} />
        <Row title="Goes to" right={labelOf(wallets, walletId)} hint="Optional" chevron last onPress={() => setPick(true)} />
      </Card>
      <T t="foot" c="slateDeep" style={{ paddingHorizontal: 6 }}>Your own presets show up next to Salary and Sideline when you add income. Hold one there to change it.</T>
      <WalletSheet open={pick} onClose={() => setPick(false)} value={walletId} onPick={setWallet} title="Goes to" none="Choose it each time" />
    </Screen>
  );
}
