import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { alpha } from '@/theme';
import { Icon, type IconName } from './icon';
import { SPRING } from '@/motion';
import { Press, s, T } from './ui';

function Dot({ on }: { on: boolean }) {
  const a = useAnimatedStyle(() => ({ transform: [{ scale: withSpring(on ? 1 : 0, SPRING) }] }));
  return <View style={[s.center, { width: 16, height: 16, borderRadius: 8, borderWidth: 1.5, borderColor: '#FFFFFF' }]}><Animated.View style={[{ width: 16, height: 16, borderRadius: 8, backgroundColor: '#FFFFFF' }, a]} /></View>;
}
/** The four dots shake when the code is wrong. */
export function Dots({ count, wrong }: { count: number; wrong: number }) {
  const x = useSharedValue(0);
  useEffect(() => { if (wrong) x.set(withSequence(...[-14, 12, -9, 6, 0].map((v) => withTiming(v, { duration: 60 })))); }, [wrong, x]);
  const a = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return <Animated.View accessible accessibilityLabel={`${count} of 4 numbers entered`} style={[{ flexDirection: 'row', gap: 20 }, a]}>{[0, 1, 2, 3].map((i) => <Dot key={i} on={i < count} />)}</Animated.View>;
}
export function PinPad({ onKey, extra, onExtra }: { onKey: (k: string) => void; extra?: { icon: IconName; label: string }; onExtra?: () => void }) {
  const key = { width: 76, height: 76, borderRadius: 38 };
  return (
    <View style={{ gap: 18, width: 284, alignSelf: 'center' }}>
      {[['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], ['x', '0', 'del']].map((row) => (
        <View key={row[0]} style={s.between}>
          {row.map((k) =>
            k === 'x' ? (
              extra ? <Press key={k} scale={0.85} onPress={onExtra} accessibilityLabel={extra.label} style={[s.center, key]}><Icon name={extra.icon} size={28} color="#FFFFFF" /></Press> : <View key={k} style={key} />
            ) : (
              <Press key={k} scale={0.85} onPress={() => onKey(k)} accessibilityLabel={k === 'del' ? 'Delete' : k} style={[s.center, key, k !== 'del' && { backgroundColor: alpha('#FFFFFF', 0.22) }]}>
                {k === 'del' ? <Icon name="del" size={28} color="#FFFFFF" /> : <T t="large" color="#FFFFFF" allowFontScaling={false}>{k}</T>}
              </Press>
            ),
          )}
        </View>
      ))}
    </View>
  );
}
