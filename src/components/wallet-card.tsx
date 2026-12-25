import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { peso } from '@/domain/money';
import type { Wallet } from '@/domain/types';
import { mix, onColor, useColors } from '@/theme';
import { Icon } from './icon';
import { QrCode } from './qr';
import { Press, ProviderTile, Rolling, s, T } from './ui';

const STOPS = [[0, 0.94], [0.15, 0.8], [0.32, 0.55], [0.5, 0.3], [0.68, 0.12], [0.85, 0.03], [1, 0]];
/** The chosen colour with a soft white glow in the bottom right corner. */
export function Glow({ color, radius = 24, strength = 1 }: { color: string; radius?: number; /** Less than 1 keeps text in that corner easy to read. */ strength?: number }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <View style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden', backgroundColor: color }]}>
      <Svg width="100%" height="100%">
        <Defs>
          <RadialGradient id={id} cx="104%" cy="108%" r="92%" rx="72%" ry="118%" fx="104%" fy="108%" gradientUnits="objectBoundingBox">
            {STOPS.map(([at, w]) => <Stop key={at} offset={at} stopColor={mix(color, '#FFFFFF', w * strength)} />)}
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

export function WalletCard({ wallet, balance, hidden, height = 200, width, onQr }: { onQr?: () => void; wallet: Pick<Wallet, 'provider' | 'name' | 'last4' | 'color' | 'credit' | 'qr' | 'logo'>; balance: number; hidden?: boolean; height?: number; width?: number }) {
  const fg = onColor(wallet.color);
  return (
    <View accessible={!wallet.qr} accessibilityLabel={`${wallet.name}, ${wallet.provider}, ${hidden ? 'balance hidden' : peso(balance)}`} style={{ height, width, borderRadius: 24, padding: 20, justifyContent: 'space-between', boxShadow: '0 8px 22px rgba(26,28,30,0.18)', backgroundColor: wallet.color }}>
      <Glow color={wallet.color} />
      <View style={[s.between, { gap: 10 }]}>
        <ProviderTile provider={wallet.provider} logo={wallet.logo} size={42} light />
        <View style={{ flex: 1 }}>
          <T t="headline" color={fg} numberOfLines={1}>{wallet.provider}</T>
          {wallet.name !== wallet.provider && <T t="footStrong" color={fg} numberOfLines={1}>{wallet.name}</T>}
        </View>
        {!!wallet.last4 && <T t="footStrong" color={fg}>•••• {wallet.last4}</T>}
      </View>
      <View>
        <T t="footStrong" color={fg}>{wallet.credit ? 'You owe' : 'Balance'}</T>
        <Rolling t="large" value={peso(wallet.credit ? Math.abs(balance) : balance)} color={fg} hidden={hidden} fit={wallet.qr ? 200 : 260} />
      </View>
      {wallet.qr && <Press onPress={onQr} disabled={!onQr} scale={0.9} accessibilityLabel={`Show the QR code of ${wallet.name}`} style={{ position: 'absolute', right: 20, bottom: 20, padding: 8, borderRadius: 16, backgroundColor: '#FFFFFF', boxShadow: '0 3px 10px rgba(0,0,0,0.14)' }}><QrCode data={wallet.qr.data} size={52} /></Press>}
    </View>
  );
}

type Small = { wallet: Wallet; sub: string; amount: string; onPress: () => void };
/** Half as wide as the page, in the wallet's color. */
export function WalletSquare({ wallet: w, sub, amount, onPress, onQr }: Small & { onQr: () => void }) {
  const fg = onColor(w.color);
  return (
    <Press scale={0.96} onPress={onPress} style={{ borderRadius: 24, height: 148, padding: 14, justifyContent: 'space-between' }}>
      <Glow color={w.color} strength={0.6} />
      <View style={s.between}>
        <ProviderTile provider={w.provider} logo={w.logo} size={38} light />
        {w.qr && <Press onPress={onQr} scale={0.88} hitSlop={8} accessibilityLabel={`Show the QR code of ${w.name}`} style={[s.center, { width: 32, height: 32, borderRadius: 11, backgroundColor: '#FFFFFF' }]}><Icon name="qr" size={17} color="#232526" /></Press>}
      </View>
      <View>
        <T t="subStrong" color={fg} numberOfLines={1}>{w.name}</T>
        <T t="foot" color={fg} numberOfLines={1}>{sub}</T>
        <T t="title" color={fg} numberOfLines={1} adjustsFontSizeToFit style={{ marginTop: 3 }}>{amount}</T>
      </View>
    </Press>
  );
}
/** One line in the wallet's color. */
export function WalletBar({ wallet: w, sub, amount, onPress }: Small) {
  const fg = onColor(w.color);
  return (
    <Press scale={0.98} onPress={onPress} style={[s.row, { borderRadius: 22, minHeight: 72, paddingHorizontal: 14 }]}>
      <Glow color={w.color} radius={22} strength={0.25} />
      <WalletTile wallet={w} light />
      <View style={{ flex: 1 }}><T t="headline" color={fg} numberOfLines={1}>{w.name}</T><T t="foot" color={fg} numberOfLines={1}>{sub}</T></View>
      <T t="amount" color={fg}>{amount}</T>
    </Press>
  );
}

/** The logo for a list, with a small mark when the wallet has a QR code. */
export function WalletTile({ wallet, light }: { wallet: Wallet; light?: boolean }) {
  const c = useColors();
  return (
    <View>
      <ProviderTile provider={wallet.provider} logo={wallet.logo} light={light} />
      {wallet.qr && <View accessibilityLabel="Has a QR code" style={[s.center, { position: 'absolute', right: -5, bottom: -5, width: 21, height: 21, borderRadius: 7, backgroundColor: c.card }]}><Icon name="qr" size={13} color={c.ink} /></View>}
    </View>
  );
}
