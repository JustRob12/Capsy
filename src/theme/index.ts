import { Platform, useColorScheme, type TextStyle } from 'react-native';
import type { ThemeName } from '@/domain/types';
import { useStore } from '@/store';

type Brand = { main: string; soft: string; tint: string; deep: string; tintDark: string; deepDark: string };
export const THEMES: Record<ThemeName, Brand> = {
  Orange: { main: '#EA5F00', soft: '#FF954D', tint: '#FFF0E5', deep: '#B84A00', tintDark: '#3B2416', deepDark: '#FFA366' },
  Ocean: { main: '#1769AA', soft: '#6FB1E0', tint: '#E6F1FA', deep: '#0F4C7D', tintDark: '#14293A', deepDark: '#7FBDEA' },
  Leaf: { main: '#1F7A4D', soft: '#7CC49B', tint: '#E6F4EC', deep: '#155A38', tintDark: '#153025', deepDark: '#86D0A6' },
  Berry: { main: '#B83272', soft: '#EE8DB8', tint: '#FCE9F2', deep: '#8A1F52', tintDark: '#3A1C2B', deepDark: '#F29BC3' },
  Violet: { main: '#5E48AD', soft: '#A896E8', tint: '#EEEAFA', deep: '#43318A', tintDark: '#272040', deepDark: '#B9AAF2' },
};

const light = { slate: '#797B7C', slateDeep: '#5F6162', ink: '#232526', line: '#E4E6E7', card: '#FFFFFF', page: '#F4F5F6', home: '#FFFFFF', over: '#C4281C', overFill: '#C4281C', overTint: '#FCEBE9', tile: '#232526', selected: '#FFFFFF' };
const dark: typeof light = { slate: '#8A8D8F', slateDeep: '#A9ACAE', ink: '#F4F5F6', line: '#303335', card: '#1D1F20', page: '#0F1011', home: '#0F1011', over: '#FF7A6E', overFill: '#CF3B2E', overTint: '#3F1F1C', tile: '#3E4244', selected: '#4A4E51' };

export type Colors = typeof light & { main: string; soft: string; tint: string; deep: string; middle: string; white: string; dark: boolean };
export const makeColors = (theme: ThemeName, isDark: boolean): Colors => {
  const b = THEMES[theme];
  return { ...(isDark ? dark : light), main: b.main, soft: b.soft, tint: isDark ? b.tintDark : b.tint, deep: isDark ? b.deepDark : b.deep, middle: isDark ? b.deep : b.soft, white: '#FFFFFF', dark: isDark };
};
const cache = new Map<string, Colors>();
export const useColors = () => {
  const system = useColorScheme();
  const look = useStore((s) => s.settings.look);
  const theme = useStore((s) => s.settings.theme);
  const isDark = look === 'dark' || (look === 'auto' && system === 'dark');
  const key = `${theme}${isDark}`;
  if (!cache.has(key)) cache.set(key, makeColors(theme, isDark));
  return cache.get(key)!;
};

/** Apple's own fonts on iPhone. Android has no licence for them, so it gets close matches. */
const ios = Platform.OS === 'ios';
const text = (weight: '400' | '600'): TextStyle => (ios ? { fontFamily: 'system-ui', fontWeight: weight } : { fontFamily: weight === '400' ? 'Inter_400Regular' : 'Inter_600SemiBold' });
const round = (weight: '600' | '700'): TextStyle => (ios ? { fontFamily: 'ui-rounded', fontWeight: weight } : { fontFamily: weight === '700' ? 'Nunito_800ExtraBold' : 'Nunito_700Bold' });

export const TYPE = {
  display: { ...round('700'), fontSize: 54, lineHeight: 62, letterSpacing: -1 },
  large: { ...round('700'), fontSize: 33, lineHeight: 40, letterSpacing: -0.4 },
  title: { ...round('700'), fontSize: 21.5, lineHeight: 28, letterSpacing: -0.2 },
  headline: { ...text('600'), fontSize: ios ? 17 : 16, lineHeight: 22, letterSpacing: ios ? undefined : -0.2 },
  body: { ...text('400'), fontSize: ios ? 17 : 16, lineHeight: 23, letterSpacing: ios ? undefined : -0.2 },
  sub: { ...text('400'), fontSize: ios ? 15 : 14.5, lineHeight: 20, letterSpacing: ios ? undefined : -0.1 },
  subStrong: { ...text('600'), fontSize: ios ? 15 : 14.5, lineHeight: 20, letterSpacing: ios ? undefined : -0.1 },
  foot: { ...text('400'), fontSize: 13, lineHeight: 18 },
  footStrong: { ...text('600'), fontSize: 13, lineHeight: 18 },
  amount: { ...round('600'), fontSize: 17, lineHeight: 22 },
  tab: { ...text('600'), fontSize: 11, lineHeight: 14 },
} satisfies Record<string, TextStyle>;
export type TypeName = keyof typeof TYPE;

export const WALLET_COLORS = [
  { name: 'Orange', color: '#EA5F00' },
  { name: 'Peach', color: '#E8772E' },
  { name: 'Ocean', color: '#125E8A' },
  { name: 'Slate', color: '#696B6C' },
  { name: 'Leaf', color: '#256F47' },
  { name: 'Berry', color: '#A8326A' },
  { name: 'Violet', color: '#5E48AD' },
];

export const mix = (a: string, b: string, t: number) => {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
};
export const alpha = (hex: string, a: number) => `${hex}${Math.round(a * 255).toString(16).padStart(2, '0')}`;
/** White or dark text, whichever is easier to read on the colour. */
export const onColor = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.4 ? '#232526' : '#FFFFFF';
};
export const hsl = (h: number, sat: number, l: number) => {
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    return Math.round(255 * (l - sat * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`.toUpperCase();
};
