import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import { providerFor } from '@/domain/catalog';
import type { Bill } from '@/domain/types';
import { useColors } from '@/theme';
import { LOGOS } from './logos';
import { SUB_LOGOS } from './sub-logos';
import { IconTile } from './ui';

/** The logo of a service, or an icon when there is none. */
export function ServiceTile({ service, icon, size = 42, logo = service ? SUB_LOGOS[service] : undefined }: { service?: string; icon: string; size?: number; logo?: number }) {
  const c = useColors();
  if (!logo) return <IconTile name={icon} size={size} />;
  return <View style={{ width: size, height: size, borderRadius: size * 0.31, overflow: 'hidden', backgroundColor: '#FFFFFF', borderWidth: StyleSheet.hairlineWidth, borderColor: c.line }}><Image source={logo} style={{ flex: 1 }} contentFit="cover" /></View>;
}
/** Finds the logo of the place an installment is paid to, from what the person typed. */
export const lenderLogo = (to = ''): number | undefined => {
  if (/home\s*credit/i.test(to)) return require('@/assets/banks/homecredit.png');
  if (/s\s?pay|shopee/i.test(to)) return SUB_LOGOS.Shopee;
  if (/laz/i.test(to)) return SUB_LOGOS.Lazada;
  if (/^g\s?(cash|gives|loan|credit)/i.test(to)) return LOGOS.GCash;
  return to ? LOGOS[providerFor(to).name] : undefined;
};
export const BillTile = ({ bill, size }: { bill: Pick<Bill, 'service' | 'icon' | 'parts'>; size?: number }) => <ServiceTile service={bill.service} icon={bill.icon} size={size} logo={bill.parts && lenderLogo(bill.parts.to)} />;
