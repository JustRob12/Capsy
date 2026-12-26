import { router, useLocalSearchParams } from 'expo-router';
import { walletLabel } from '@/domain/types';
import { useRef, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';
import type Svg from 'react-native-svg';
import { Icon } from '@/components/icon';
import { confirm, toast } from '@/components/overlays';
import { QrAdder, QrCode } from '@/components/qr';
import { Sheet } from '@/components/sheet';
import { Button, enter, ProviderTile, Round, Row, s, Screen, T } from '@/components/ui';
import { Glow } from '@/components/wallet-card';
import { shortDate } from '@/domain/dates';
import { shareImage } from '@/services/backup';
import { useStore } from '@/store';
import { onColor, useColors } from '@/theme';

/** The code large enough to scan from another phone. */
export default function WalletQrCode() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { width, height } = useWindowDimensions();
  const w = useStore((x) => x.wallets.find((y) => y.id === id));
  const [more, setMore] = useState(false);
  const [adding, setAdding] = useState(false);
  const picture = useRef<Svg>(null);
  if (!w?.qr) return <Screen title="QR code" left="close"><T center c="slateDeep">This wallet has no QR code.</T></Screen>;
  const fg = onColor(w.color);
  const size = Math.min(width - 128, height * 0.42);
  const share = () => {
    try {
      picture.current?.toDataURL((base64) => { shareImage(`capsy-qr-${w.provider.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`, base64).catch(() => toast('The picture could not be shared')); }, { width: 1024, height: 1024 });
    } catch { toast('The picture could not be shared'); }
  };
  const remove = async () => {
    setMore(false);
    const { qr } = w;
    if (!(await confirm({ title: 'Remove this QR code?', message: `It is only taken off this wallet. Your real ${w.provider} code keeps working.`, yes: 'Remove QR code', no: 'Keep it' }))) return;
    router.back();
    setTimeout(() => { useStore.getState().updateWallet(id, { qr: undefined }); toast('QR code removed', () => useStore.getState().updateWallet(id, { qr })); }, 350);
  };
  return (
    <Screen title={walletLabel(w)} left="close" right={<Round icon="more" label="More" onPress={() => setMore(true)} />} footer={<Button label="Share picture" onPress={share} />}>
      <Animated.View entering={enter(0)} style={{ borderRadius: 32, padding: 24, gap: 20, alignItems: 'center', backgroundColor: w.color, boxShadow: '0 8px 22px rgba(26,28,30,0.18)' }}>
        <Glow color={w.color} radius={32} />
        <View style={[s.row, { alignSelf: 'stretch' }]}>
          <ProviderTile provider={w.provider} logo={w.logo} size={42} light />
          <View style={{ flex: 1 }}><T t="headline" color={fg} numberOfLines={1}>{w.name}</T>{!!w.sub && <T t="footStrong" color={fg} numberOfLines={1}>{w.sub}</T>}</View>
          {!!w.last4 && <T t="footStrong" color={fg}>•••• {w.last4}</T>}
        </View>
        <View accessible accessibilityLabel={`QR code for ${walletLabel(w)}`} style={{ padding: 20, borderRadius: 26, backgroundColor: '#FFFFFF' }}><QrCode data={w.qr.data} size={size} /></View>
        <View style={{ alignItems: 'center', gap: 2 }}>
          <T t="title" color={fg}>Scan to pay me</T>
          {!!w.qr.name && <T t="sub" color={fg} center>{w.qr.name}</T>}
        </View>
      </Animated.View>
      <View style={[s.center, { flexDirection: 'row', gap: 8, paddingHorizontal: 12 }]}><Icon name="sun" size={16} color={c.slateDeep} /><T t="sub" c="slateDeep" style={{ flexShrink: 1 }}>Turn up the brightness if it does not scan</T></View>
      {/* The shared picture is drawn off screen, with a white border around the code. */}
      <View pointerEvents="none" style={{ position: 'absolute', left: -2000, top: 0 }}><QrCode ref={picture} data={w.qr.data} size={320} quiet={4} /></View>
      <Sheet open={more} onClose={() => setMore(false)} title={`${walletLabel(w)} QR`} sub={`Added on ${shortDate(new Date(w.qr.added))}`}>
        <View>
          <Row icon="photo" title="Change QR code" sub="Choose or scan a new one" onPress={() => { setMore(false); setAdding(true); }} />
          <Row icon="trash" title="Remove QR code" sub="The wallet and its entries stay" last onPress={remove} />
        </View>
      </Sheet>
      <QrAdder open={adding} onClose={() => setAdding(false)} onSave={(qr) => { useStore.getState().updateWallet(id, { qr }); toast('QR code changed'); }} />
    </Screen>
  );
}
