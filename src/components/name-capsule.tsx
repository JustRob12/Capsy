import { TextInput, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useStreak } from '@/store';
import { TYPE, useColors } from '@/theme';
import { Icon } from './icon';
import { Kin } from './kin';
import { SOFT } from '@/motion';
import { Card, Chip, layout, Press, s, T } from './ui';

const NAMES = ['Kin', 'Pip', 'Mochi', 'Bean', 'Sunny', 'Tala', 'Peso', 'Bulan', 'Coco', 'Ube'];
export function NameCapsule({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const c = useColors();
  const streak = useStreak();
  const spin = useSharedValue(0);
  const a = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.value * 360}deg` }] }));
  const shuffle = () => {
    spin.set(withSequence(withSpring(1, SOFT), withTiming(0, { duration: 0 })));
    const other = NAMES.filter((n) => n !== value);
    onChange(other[Math.floor(Math.random() * other.length)]);
  };
  return (
    <>
      <View style={[s.center, { backgroundColor: c.tint, borderRadius: 26, paddingTop: 14, paddingBottom: 20 }]}>
        <Kin size={214} count={streak.count} level={streak.level} pose={value.trim() ? 'wave' : 'listen'} />
        <Animated.View layout={layout} style={{ backgroundColor: c.main, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 8, marginTop: 4 }}><T t="subStrong" color="#FFFFFF">{value.trim() || '?'}</T></Animated.View>
      </View>
      <Card pad={8} style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 18 }}>
        <TextInput accessibilityLabel="Capsule name" value={value} onChangeText={onChange} maxLength={14} placeholder="ex. Kin" placeholderTextColor={c.slate} selectionColor={c.main} returnKeyType="done" style={[TYPE.title, { flex: 1, color: c.ink, height: 48, lineHeight: undefined, paddingVertical: 0 }]} />
        <Press scale={0.85} onPress={shuffle} accessibilityLabel="Pick a random name" style={[s.center, { width: 46, height: 46, borderRadius: 23, backgroundColor: c.tint }]}><Animated.View style={a}><Icon name="shuffle" size={21} color={c.main} /></Animated.View></Press>
      </Card>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{NAMES.slice(0, 5).map((n) => <Chip key={n} label={n} on={n === value} onPress={() => onChange(n)} />)}</View>
    </>
  );
}
