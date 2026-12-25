import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import type { Bill } from '@/domain/types';
import { useColors } from '@/theme';
import { SUB_LOGOS } from './sub-logos';
import { IconTile } from './ui';

/** The logo of a service, or an icon when there is none. */
export function ServiceTile({ service, icon, size = 44 }: { service?: string; icon: string; size?: number }) {
  const c = useColors();
  const logo = service ? SUB_LOGOS[service] : undefined;
  if (!logo) return <IconTile name={icon} size={size} />;
  return <View style={{ width: size, height: size, borderRadius: size * 0.31, overflow: 'hidden', backgroundColor: '#FFFFFF', borderWidth: StyleSheet.hairlineWidth, borderColor: c.line }}><Image source={logo} style={{ flex: 1 }} contentFit="cover" /></View>;
}
export const BillTile = ({ bill }: { bill: Pick<Bill, 'service' | 'icon'> }) => <ServiceTile service={bill.service} icon={bill.icon} />;
