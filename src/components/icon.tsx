import Ionicons from '@expo/vector-icons/Ionicons';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import type { ComponentProps } from 'react';
import { Platform, Text, View } from 'react-native';
import { useColors } from '@/theme';

type Ion = ComponentProps<typeof Ionicons>['name'];
// SF Symbols on iPhone. Their licence covers Apple devices only, so Android uses matching open icons.
const ICONS = {
  home: ['house.fill', 'home'],
  card: ['creditcard.fill', 'card'],
  calendar: ['calendar', 'calendar'],
  chart: ['chart.bar.fill', 'bar-chart'],
  plus: ['plus', 'add'],
  minus: ['minus', 'remove'],
  bell: ['bell.fill', 'notifications'],
  people: ['person.2.fill', 'people'],
  flame: ['flame.fill', 'flame'],
  help: ['questionmark.circle.fill', 'help-circle'],
  stack: ['square.stack.fill', 'layers'],
  person: ['person.fill', 'person'],
  right: ['chevron.right', 'chevron-forward'],
  left: ['chevron.left', 'chevron-back'],
  down: ['chevron.down', 'chevron-down'],
  close: ['xmark', 'close'],
  check: ['checkmark', 'checkmark'],
  checkCircle: ['checkmark.circle.fill', 'checkmark-circle'],
  food: ['fork.knife', 'restaurant'],
  cup: ['cup.and.saucer.fill', 'cafe'],
  bus: ['bus.fill', 'bus'],
  car: ['car.fill', 'car'],
  cart: ['cart.fill', 'cart'],
  bag: ['bag.fill', 'bag'],
  bolt: ['bolt.fill', 'flash'],
  wifi: ['wifi', 'wifi'],
  drop: ['drop.fill', 'water'],
  bank: ['building.columns.fill', 'business'],
  peso: ['pesosign.circle.fill', 'cash'],
  phone: ['iphone', 'phone-portrait'],
  film: ['film.fill', 'film'],
  gift: ['gift.fill', 'gift'],
  plane: ['airplane', 'airplane'],
  laptop: ['laptopcomputer', 'laptop-outline'],
  shield: ['checkmark.shield.fill', 'shield-checkmark'],
  target: ['target', 'radio-button-on'],
  mic: ['mic.fill', 'mic'],
  scan: ['doc.text.viewfinder', 'scan'],
  camera: ['camera.fill', 'camera'],
  photo: ['photo.fill', 'image'],
  qr: ['qrcode', 'qr-code'],
  search: ['magnifyingglass', 'search'],
  gear: ['gearshape.fill', 'settings'],
  lock: ['lock.fill', 'lock-closed'],
  face: ['faceid', 'finger-print'],
  swap: ['arrow.up.arrow.down', 'swap-vertical'],
  grid: ['square.grid.2x2.fill', 'grid'],
  list: ['list.bullet', 'list'],
  more: ['ellipsis', 'ellipsis-horizontal'],
  pencil: ['pencil', 'pencil'],
  del: ['delete.left', 'backspace-outline'],
  doc: ['doc.text.fill', 'document-text'],
  share: ['square.and.arrow.up', 'share-outline'],
  cloud: ['cloud.fill', 'cloud'],
  globe: ['globe', 'globe'],
  heart: ['heart.fill', 'heart'],
  briefcase: ['briefcase.fill', 'briefcase'],
  clock: ['clock.fill', 'time'],
  sun: ['sun.max.fill', 'sunny'],
  flag: ['flag.fill', 'flag'],
  tag: ['tag.fill', 'pricetag'],
  repeat: ['repeat', 'repeat'],
  shuffle: ['shuffle', 'shuffle'],
  dropper: ['eyedropper.halffull', 'color-fill'],
  eye: ['eye.fill', 'eye'],
  eyeOff: ['eye.slash.fill', 'eye-off'],
  torch: ['flashlight.on.fill', 'flashlight'],
  building: ['building.2.fill', 'business'],
  trend: ['chart.line.uptrend.xyaxis', 'trending-up'],
  trash: ['trash', 'trash-outline'],
  medkit: ['cross.case.fill', 'medkit'],
  sparkles: ['sparkles', 'sparkles'],
} satisfies Record<string, [string, Ion]>;
export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 20, color }: { name: IconName | (string & {}); size?: number; color: string }) {
  const c = useColors();
  if (name === 'peso' && Platform.OS !== 'ios')
    return (
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
        <Text allowFontScaling={false} style={{ fontFamily: 'Inter_500Medium', fontSize: size * 0.62, lineHeight: size * 0.86, color: color === '#FFFFFF' ? c.main : '#FFFFFF' }}>₱</Text>
      </View>
    );
  const [sf, ion] = ICONS[name as IconName] ?? ICONS.tag;
  if (Platform.OS === 'ios') return <SymbolView name={sf as SymbolViewProps['name']} size={size * 1.12} tintColor={color} weight="medium" />;
  return <Ionicons name={ion as Ion} size={size * 1.08} color={color} />;
}
