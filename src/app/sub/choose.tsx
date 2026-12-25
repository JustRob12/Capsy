import { router } from 'expo-router';
import { useState } from 'react';
import { TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { ServiceTile } from '@/components/bill-tile';
import { Icon } from '@/components/icon';
import { Card, enter, Press, Row, s, Screen, Section, T } from '@/components/ui';
import { POPULAR_SUBS, SERVICES, subIcon } from '@/domain/services';
import { TYPE, useColors } from '@/theme';

function Grid({ names }: { names: string[] }) {
  const c = useColors();
  return (
    <Card pad={6} style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
      {names.map((name) => (
        <Press key={name} onPress={() => router.push({ pathname: '/sub', params: { service: name } })} accessibilityLabel={name} style={[s.center, { width: '25%', height: 92, gap: 6 }]}>
          <ServiceTile service={name} icon={subIcon(name)} size={50} />
          <T t="foot" color={c.ink} center numberOfLines={1} style={{ width: '94%' }}>{name}</T>
        </Press>
      ))}
    </Card>
  );
}

export default function ChooseSub() {
  const c = useColors();
  const [q, setQ] = useState('');
  const word = q.trim().toLowerCase();
  const found = SERVICES.flatMap((g) => g.names).filter((n) => n.toLowerCase().includes(word));
  const other = <Card pad={4} style={{ paddingHorizontal: 16 }}><Row icon="plus" title={word && !found.length ? `Use “${q.trim()}”` : 'Something else'} sub="Name it yourself" chevron last onPress={() => router.push({ pathname: '/sub', params: { name: q.trim() } })} /></Card>;
  return (
    <Screen title="Add a subscription" left="close">
      <Animated.View entering={enter(0)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, height: 48, borderRadius: 24, backgroundColor: c.card, paddingHorizontal: 16 }}>
        <Icon name="search" size={18} color={c.slateDeep} />
        <TextInput accessibilityLabel="Search subscriptions" value={q} onChangeText={setQ} placeholder="Search subscriptions" placeholderTextColor={c.slateDeep} selectionColor={c.main} autoCorrect={false} style={[TYPE.body, { flex: 1, color: c.ink, height: 46, lineHeight: undefined, paddingVertical: 0 }]} />
      </Animated.View>
      {word ? (
        <>{found.length > 0 && <Grid names={found} />}{other}</>
      ) : (
        <>
          <Section i={1} title="Popular"><Grid names={POPULAR_SUBS} /></Section>
          {other}
          {SERVICES.map((g) => <Section key={g.title} title={g.title}><Grid names={g.names} /></Section>)}
        </>
      )}
    </Screen>
  );
}
