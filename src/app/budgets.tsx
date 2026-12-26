import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { toast } from '@/components/overlays';
import { Button, Card, cheer, enter, Field, IconTile, s, Screen, T } from '@/components/ui';
import Animated from 'react-native-reanimated';
import { expenseCategories } from '@/domain/catalog';
import { periodWord } from '@/domain/budget';
import { peso, showTyped, toNumber } from '@/domain/money';
import type { CategoryId } from '@/domain/types';
import { useStore, useSummary } from '@/store';

export default function Budgets() {
  const settings = useStore((x) => x.settings);
  const sum = useSummary();
  const [v, setV] = useState<Partial<Record<CategoryId, string>>>(Object.fromEntries(Object.entries(settings.budgets).map(([k, n]) => [k, String(n)])));
  const list = expenseCategories(settings.budgets).filter((x) => x.id !== 'bills');
  const total = list.reduce((n, x) => n + toNumber(v[x.id] ?? ''), 0);
  const room = sum.income - sum.bills - total;
  const save = () => {
    useStore.getState().set({ budgets: Object.fromEntries(list.flatMap((x) => (toNumber(v[x.id] ?? '') ? [[x.id, toNumber(v[x.id]!)]] : []))) });
    cheer();
    router.back();
    toast('Budgets saved');
  };
  return (
    <Screen title="Budgets" left="close" footer={<Button label="Save budgets" onPress={save} />}>
      <Animated.View entering={enter(0)} style={{ gap: 4, paddingHorizontal: 4 }}><T t="large">How much each {periodWord(settings)}?</T><T c={sum.hasJob && room < 0 ? 'over' : 'slateDeep'}>{!sum.hasJob ? `These budgets add up to ${peso(total)} a month.` : room < 0 ? `This is ${peso(-room)} more than you have after bills.` : `${peso(room)} is still free after bills and these budgets.`}</T></Animated.View>
      <Card i={1} pad={4} style={{ paddingHorizontal: 16 }}>
        {list.map((x, i) => <View key={x.id} style={[s.row, { minHeight: 62 }]}><IconTile name={x.icon} /><View style={{ flex: 1 }}><Field label={x.name} prefix="₱" placeholder="ex. 3,000" keyboardType="decimal-pad" maxLength={10} value={v[x.id] ? showTyped(v[x.id]!) : ''} onChangeText={(t) => setV({ ...v, [x.id]: t.replace(/[^\d.]/g, '') })} last={i === list.length - 1} /></View></View>)}
      </Card>
    </Screen>
  );
}
