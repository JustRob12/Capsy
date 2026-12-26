import { View } from 'react-native';
import Animated, { useAnimatedStyle, withSpring, withTiming } from 'react-native-reanimated';
import { useColors } from '@/theme';
import { Icon } from './icon';
import { SPRING } from '@/motion';
import { Press, s } from './ui';

function One({ name, on, onPress }: { name: string; on: boolean; onPress: () => void }) {
  const c = useColors();
  const a = useAnimatedStyle(() => ({ backgroundColor: withTiming(on ? c.main : c.tint, { duration: 180 }), transform: [{ scale: withSpring(on ? 1.06 : 1, SPRING) }] }));
  return <Press onPress={onPress} accessibilityLabel={`${name} icon`} accessibilityState={{ selected: on }}><Animated.View style={[s.center, { width: 40, height: 40, borderRadius: 14 }, a]}><Icon name={name} size={20} color={on ? '#FFFFFF' : c.main} /></Animated.View></Press>;
}
export const IconPicker = ({ icons, value, onChange, row }: { row?: boolean; icons: string[]; value: string; onChange: (v: string) => void }) => (
  <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 10 }}>{icons.map((n) => <View key={n} style={{ width: `${100 / (icons.length > 6 && !row ? icons.length / 2 : icons.length)}%`, alignItems: 'center' }}><One name={n} on={n === value} onPress={() => onChange(n)} /></View>)}</View>
);
