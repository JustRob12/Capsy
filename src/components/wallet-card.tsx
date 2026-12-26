import { useIsFocused } from 'expo-router/react-navigation';
import { memo } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { peso } from '@/domain/money';
import { walletLabel, type Wallet } from '@/domain/types';
import { useStreak } from '@/store';
import { onColor, useColors } from '@/theme';
import { Icon } from './icon';
import { Kin, type Pose } from './kin';
import { Press, ProviderTile, s, T } from './ui';

/** The chosen colour with a soft white glow in the bottom right corner. One small picture is shared by every card, so a page full of wallets opens quickly. */
export function Glow({ color, radius = 24, strength = 1 }: { color: string; radius?: number; /** Less than 1 keeps text in that corner easy to read. */ strength?: number }) {
  return (
    <View style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden', backgroundColor: color }]}>
      <Image source={require('@/assets/glow.png')} fadeDuration={0} resizeMode="stretch" style={{ width: '100%', height: '100%', opacity: strength }} />
    </View>
  );
}

const HIDDEN = '₱••••';
type Shown = Pick<Wallet, 'provider' | 'name' | 'sub' | 'last4' | 'color' | 'credit' | 'qr' | 'logo'>;
function Head({ wallet, size = 34 }: { wallet: Shown; size?: number }) {
  const fg = onColor(wallet.color);
  return (
    <View style={[s.between, { gap: 10 }]}>
      <ProviderTile provider={wallet.provider} logo={wallet.logo} size={size} light />
      <View style={{ flex: 1 }}>
        <T t="headline" color={fg} numberOfLines={1}>{wallet.name}</T>
        {!!wallet.sub && <T t="foot" color={fg} numberOfLines={1}>{wallet.sub}</T>}
      </View>
      {!!wallet.last4 && <T t="footStrong" color={fg}>•••• {wallet.last4}</T>}
    </View>
  );
}

/** The bank card. Its amount is plain text, because rolling digits on every card made Wallets slow to open. */
export const WalletCard = memo(function WalletCard({ wallet, balance, hidden, height = 150, onQr }: { onQr?: () => void; wallet: Shown; balance: number; hidden?: boolean; height?: number }) {
  const fg = onColor(wallet.color);
  const amount = hidden ? HIDDEN : peso(wallet.credit ? Math.abs(balance) : balance);
  return (
    <View accessible={!wallet.qr} accessibilityLabel={`${walletLabel(wallet)}, ${hidden ? 'balance hidden' : peso(balance)}`} style={{ height, borderRadius: 22, padding: 14, paddingBottom: 12, justifyContent: 'space-between' }}>
      <Glow color={wallet.color} radius={22} />
      <Head wallet={wallet} />
      <View style={{ paddingRight: wallet.qr ? 44 : 0 }}>
        <T t="foot" color={fg}>{wallet.credit ? 'You owe' : 'Balance'}</T>
        <T t={height > 130 ? 'large' : 'title'} color={fg} numberOfLines={1} adjustsFontSizeToFit>{amount}</T>
      </View>
      {wallet.qr && <Press onPress={onQr} disabled={!onQr} scale={0.9} hitSlop={8} accessibilityLabel={`Show the QR code of ${walletLabel(wallet)}`} style={[s.center, { position: 'absolute', right: 14, bottom: 14, width: 34, height: 34, borderRadius: 11, backgroundColor: '#FFFFFF' }]}><Icon name="qr" size={18} color="#232526" /></Press>}
    </View>
  );
});
/** Only the top of the card, for the page of one wallet. */
export function WalletStrip({ wallet }: { wallet: Shown }) {
  return <View style={{ height: 64, borderRadius: 20, paddingHorizontal: 14, justifyContent: 'center' }}><Glow color={wallet.color} radius={20} /><Head wallet={wallet} size={38} /></View>;
}

type Small = { wallet: Wallet; sub: string; amount: string; onOpen: (id: string) => void };
/** A small container in the wallet's color, three to a row. */
export const WalletSquare = memo(function WalletSquare({ wallet: w, sub, amount, onOpen }: Small) {
  const fg = onColor(w.color);
  return (
    <Press scale={0.96} onPress={() => onOpen(w.id)} accessibilityLabel={`${walletLabel(w)}, ${amount}`} style={{ borderRadius: 20, height: 116, padding: 11, justifyContent: 'space-between' }}>
      <Glow color={w.color} radius={20} strength={0.55} />
      <ProviderTile provider={w.provider} logo={w.logo} size={30} light />
      <View>
        <T t="subStrong" color={fg} numberOfLines={1}>{w.name}</T>
        {!!sub && <T t="foot" color={fg} numberOfLines={1}>{sub}</T>}
        <T t="amount" color={fg} numberOfLines={1} adjustsFontSizeToFit>{amount}</T>
      </View>
    </Press>
  );
});
/** One line in the wallet's color. */
export const WalletBar = memo(function WalletBar({ wallet: w, sub, amount, onOpen }: Small) {
  const fg = onColor(w.color);
  return (
    <Press scale={0.98} onPress={() => onOpen(w.id)} style={[s.row, { borderRadius: 18, height: 56, paddingHorizontal: 11 }]}>
      <Glow color={w.color} radius={18} strength={0.25} />
      <ProviderTile provider={w.provider} logo={w.logo} size={34} light />
      <View style={{ flex: 1 }}><T t="headline" color={fg} numberOfLines={1}>{w.name}</T>{!!sub && <T t="foot" color={fg} numberOfLines={1}>{sub}</T>}</View>
      <T t="amount" color={fg}>{amount}</T>
    </Press>
  );
});

const KIN = 118;
/** Room above the card that the capsule needs, so it stays clear of the buttons at the top of the page. */
export const KIN_ROOM = 106;
/** The capsule standing on the edge of the card that follows. It takes no room of its own. */
export function CardKin({ pose, hidden, right = 46 }: { pose: Pose; hidden?: boolean; right?: number }) {
  const focused = useIsFocused();
  const streak = useStreak();
  const shown = hidden ? 'hide' : pose;
  return (
    <View pointerEvents="box-none" style={{ height: 0, zIndex: 1 }}>
      <Animated.View key={shown} entering={FadeIn.duration(220)} style={{ position: 'absolute', right, top: -KIN * 0.915 }}>
        <Kin size={KIN} pose={shown} level={streak.level} count={streak.count} still={!focused} />
      </Animated.View>
    </View>
  );
}
