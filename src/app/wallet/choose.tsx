import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { TextInput, View } from 'react-native';
import { Icon } from '@/components/icon';
import { Card, enter, Press, ProviderTile, Row, s, Screen, Section, T, layout } from '@/components/ui';
import Animated from 'react-native-reanimated';
import { POPULAR, PROVIDERS } from '@/domain/catalog';
import { answerBank } from '@/services/pick-bank';
import { TYPE, useColors } from '@/theme';

export default function Choose() {
  const c = useColors();
  const p = useLocalSearchParams<{ type?: string; credit?: string; /** The bank of the wallet being edited. Then the choice goes back to that page. */ now?: string }>();
  const editing = p.now !== undefined;
  useEffect(() => (editing ? () => answerBank() : undefined), [editing]);
  const giveBack = (name: string, own: boolean) => { answerBank({ name, own }); router.back(); };
  const [q, setQ] = useState('');
  const pick = (provider: string) => (editing ? giveBack(provider, false) : router.push({ pathname: '/wallet/new', params: { provider, ...(p.credit && { credit: '1' }) } }));
  const mark = (name: string) => name === p.now && <Icon name="check" size={18} color={c.main} />;
  const list = PROVIDERS.filter((x) => (p.credit ? x.type === 'Bank' : !p.type || x.type === p.type) && x.name.toLowerCase().includes(q.trim().toLowerCase()));
  const all = !q.trim() && !p.type && !p.credit;
  const popular = all ? list.slice(0, POPULAR) : [];
  const more = list.slice(popular.length);
  return (
    <Screen title={editing ? 'Change bank' : p.credit ? 'Add a credit card' : 'Add a wallet'} left="close">
      <Animated.View entering={enter(0)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, height: 48, borderRadius: 24, backgroundColor: c.card, paddingHorizontal: 16 }}>
        <Icon name="search" size={18} color={c.slateDeep} />
        <TextInput accessibilityLabel="Search banks and e-wallets" value={q} onChangeText={setQ} placeholder="Search banks and e-wallets" placeholderTextColor={c.slateDeep} selectionColor={c.main} autoCorrect={false} style={[TYPE.body, { flex: 1, color: c.ink, height: 46, lineHeight: undefined, paddingVertical: 0 }]} />
      </Animated.View>
      {popular.length > 0 && (
        <Section i={1} title="Popular">
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {popular.map((x) => <Press key={x.name} onPress={() => pick(x.name)} accessibilityState={{ selected: x.name === p.now }} style={[s.center, { width: '22%', flexGrow: 1, height: 92, borderRadius: 22, backgroundColor: c.card, gap: 8, borderWidth: 2, borderColor: x.name === p.now ? c.main : c.card }]}><ProviderTile provider={x.name} /><T t="footStrong" numberOfLines={1}>{x.name}</T></Press>)}
          </View>
        </Section>
      )}
      {more.length > 0 && (
        <Section i={2} title={all ? 'More banks' : p.type === 'E-bank' ? 'E-wallets and digital banks' : 'Banks'}>
          <Card pad={4} style={{ paddingHorizontal: 16 }}>{more.map((x, i) => <Row key={x.name} tile={<ProviderTile provider={x.name} />} title={x.name} sub={x.note} chevron last={i === more.length - 1} onPress={() => pick(x.name)}>{mark(x.name)}</Row>)}</Card>
        </Section>
      )}
      <Card i={3} pad={4} style={{ paddingHorizontal: 16 }}>
        <Animated.View layout={layout}>
          {!p.credit && !p.type && <Row tile={<ProviderTile provider="Cash" />} title="Cash" sub="Money on hand" chevron onPress={() => pick('Cash')}>{mark('Cash')}</Row>}
          <Row icon="plus" title={q.trim() && !list.length ? `Use “${q.trim()}”` : 'Something else'} sub="Name it yourself" chevron last onPress={() => editing ? giveBack(q.trim(), true) : router.push({ pathname: '/wallet/new', params: { provider: q.trim(), other: '1', type: p.type ?? '', ...(p.credit && { credit: '1' }) } })} />
        </Animated.View>
      </Card>
    </Screen>
  );
}
