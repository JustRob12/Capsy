import { View } from 'react-native';
import { useColors } from '@/theme';
import { Icon } from './icon';
import { Press, s, T } from './ui';

const KEYS = [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], ['.', '0', 'del']];
export function Keypad({ onKey }: { onKey: (k: string) => void }) {
  const c = useColors();
  return (
    <View style={{ gap: 8 }}>
      {KEYS.map((row) => (
        <View key={row[0]} style={{ flexDirection: 'row', gap: 8 }}>
          {row.map((k) => (
            <Press key={k} scale={0.92} onPress={() => onKey(k)} accessibilityLabel={k === 'del' ? 'Delete' : k === '.' ? 'Point' : k} style={[s.center, { flex: 1, height: 52, borderRadius: 18, backgroundColor: c.card }]}>
              {k === 'del' ? <Icon name="del" size={24} color={c.ink} /> : <T t="title">{k}</T>}
            </Press>
          ))}
        </View>
      ))}
    </View>
  );
}
