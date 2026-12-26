import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { IconPicker } from '@/components/icon-picker';
import { confirm, toast } from '@/components/overlays';
import { InputSheet } from '@/components/pickers';
import { Button, Card, cheer, IconTile, Press, Rolling, Round, Row, s, Screen, T, Toggle } from '@/components/ui';
import { periodWord } from '@/domain/budget';
import { categoryFor, expenseCategories, PRESET_ICONS, READY_MADE } from '@/domain/catalog';
import { peso, toNumber } from '@/domain/money';
import { newId, useStore } from '@/store';
import { TYPE, useColors } from '@/theme';

export default function PresetForm() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const settings = useStore((x) => x.settings);
  const { budgets, presets } = settings;
  const word = periodWord(settings);
  const old = presets.find((p) => p.id === id);
  const [name, setName] = useState(old?.name ?? '');
  const [icon, setIcon] = useState(old?.icon ?? PRESET_ICONS[0]);
  const [amount, setAmount] = useState(old?.amount ?? 500);
  const [use, setUse] = useState(old ? budgets[old.id] !== undefined : true);
  const [typing, setTyping] = useState(false);
  const title = name.trim();
  // Two categories with one name could not be told apart when logging an expense.
  const taken = [...expenseCategories(budgets), ...READY_MADE, ...presets.filter((p) => !p.gone).map((p) => categoryFor(p.id))].some((x) => x.id !== old?.id && x.name.toLowerCase() === title.toLowerCase());
  const step = amount < 1000 ? 50 : 100;
  const save = () => {
    const st = useStore.getState();
    const p = { id: old?.id ?? `my-${newId()}`, name: title, icon, amount };
    st.savePreset(p);
    const { [p.id]: _, ...others } = budgets;
    st.set({ budgets: use ? { ...others, [p.id]: amount } : others });
    cheer();
    router.back();
    toast(use ? `${title} is in your budgets` : `${title} is in My presets`);
  };
  const remove = async () => {
    if (!old || !(await confirm({ title: `Delete ${old.name}?`, message: 'It leaves your presets and budgets. Expenses you already logged keep its name.', yes: 'Delete preset', no: 'Keep it' }))) return;
    useStore.getState().removePreset(old.id);
    router.back();
    toast(`${old.name} is deleted`);
  };
  return (
    <Screen title={old ? 'Edit preset' : 'New preset'} left="close" footer={<><Button label="Save preset" disabled={!title || taken || !amount} onPress={save} />{old && <Button label="Delete preset" kind="quiet" onPress={remove} />}</>}>
      <Card i={0} style={{ gap: 14 }}>
        <View style={s.row}>
          <IconTile name={icon} size={58} color="#FFFFFF" bg={c.main} />
          <View style={{ flex: 1 }}><T t="foot" c={taken ? 'over' : 'slateDeep'}>{taken ? 'You already have this one' : 'Preset name'}</T><TextInput autoFocus={!old} accessibilityLabel="Preset name" value={name} onChangeText={setName} maxLength={18} placeholder="ex. gym" placeholderTextColor={c.slate} selectionColor={c.main} style={[TYPE.title, { color: c.ink, height: 38, lineHeight: undefined, paddingVertical: 0 }]} /></View>
        </View>
        <IconPicker icons={PRESET_ICONS} value={icon} onChange={setIcon} />
      </Card>
      <Card i={1} style={s.between}>
        <Round icon="minus" label="Less" color={c.main} bg={c.tint} onPress={() => setAmount(Math.max(50, amount - (amount <= 1000 ? 50 : 100)))} />
        <Press onPress={() => setTyping(true)} accessibilityLabel="Type the amount" style={{ alignItems: 'center' }}><Rolling t="large" value={peso(amount)} fit={190} /><T t="sub" c="slateDeep">each {word}</T></Press>
        <Round icon="plus" label="More" color={c.main} bg={c.tint} onPress={() => setAmount(amount + step)} />
      </Card>
      <Card i={2} pad={4} style={{ paddingHorizontal: 16 }}><Row title={`Add it to this ${word} too`} sub="Or keep it in My presets for later" last><Toggle label={`Add it to this ${word} too`} value={use} onChange={setUse} /></Row></Card>
      <InputSheet open={typing} onClose={() => setTyping(false)} money title={`How much each ${word}?`} value={String(amount)} onSave={(v) => { if (toNumber(v) >= 1) setAmount(toNumber(v)); }} />
    </Screen>
  );
}
