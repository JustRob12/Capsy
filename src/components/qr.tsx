import { CameraView, scanFromURLAsync, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { useMemo, useRef, useState, type Ref } from 'react';
import { Linking, Modal, Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Rect } from 'react-native-svg';
import { qrPath, readQr } from '@/domain/qr';
import type { WalletQr } from '@/domain/types';
import { withoutLocking } from '@/services/lock';
import { alpha, useColors } from '@/theme';
import { Icon } from './icon';
import { toast } from './overlays';
import { Sheet } from './sheet';
import { Button, buzz, cheer, Field, Round, Row, s, T } from './ui';

/** Always dark on white, also in dark mode, so other phones can read it. */
export function QrCode({ data, size, quiet = 0, ref }: { data: string; size: number; quiet?: number; ref?: Ref<Svg> }) {
  const { d, size: n } = useMemo(() => qrPath(data), [data]);
  const box = n + quiet * 2;
  return (
    <Svg ref={ref} width={size} height={size} viewBox={`${-quiet} ${-quiet} ${box} ${box}`}>
      <Rect x={-quiet} y={-quiet} width={box} height={box} fill="#FFFFFF" />
      <Path d={d} fill="#111111" />
    </Svg>
  );
}

/** Asks for a picture or the camera, finds the code, and lets the person check it before it is saved. */
export function QrAdder({ open, onClose, onSave }: { open: boolean; onClose: () => void; onSave: (qr: WalletQr) => void }) {
  const c = useColors();
  const inset = useSafeAreaInsets();
  const [permission, ask] = useCameraPermissions();
  const [camera, setCamera] = useState(false);
  const [found, setFound] = useState<string>();
  const [name, setName] = useState('');
  const [crop, setCrop] = useState(false);
  const done = useRef(false);
  const info = found ? readQr(found) : undefined;

  const take = (data?: string) => {
    if (!data) { buzz(); setCrop(true); toast('No QR code found. Choose it again and crop close to the code.'); return; }
    try { qrPath(data); } catch { buzz(); toast('This QR code holds too much to save'); return; }
    cheer();
    setCrop(false);
    setName(readQr(data).name ?? '');
    setFound(data);
  };
  const choose = async () => {
    onClose();
    try {
      const p = await withoutLocking(() => ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1, allowsEditing: crop }));
      if (p.canceled) return;
      take((await scanFromURLAsync(p.assets[0].uri, ['qr']))[0]?.data);
    } catch { buzz(); toast(Platform.OS === 'web' ? 'QR codes can be read only in the phone app' : 'This picture could not be read'); }
  };
  const scan = async () => {
    const p = permission?.granted ? permission : await withoutLocking(ask);
    onClose();
    if (p.granted) { done.current = false; setCamera(true); return; }
    if (p.canAskAgain) toast('Capsy needs the camera to scan a code');
    else Linking.openSettings();
  };
  const save = () => {
    onSave({ data: found!, name: name.trim() || undefined, added: new Date().toISOString() });
    setFound(undefined);
  };
  return (
    <>
      <Sheet open={open} onClose={onClose} title="Add your QR code" sub="Use the one from your bank or e-wallet app.">
        <View>
          <Row icon="photo" title="Choose from Photos" sub="A screenshot or saved picture" onPress={choose} />
          <Row icon="camera" title="Scan with the camera" sub="For a printed code" last onPress={scan} />
        </View>
        <View style={[s.row, { gap: 10, alignItems: 'flex-start', borderRadius: 18, padding: 14, backgroundColor: c.tint }]}><Icon name="lock" size={16} color={c.deep} /><T t="sub" style={{ flex: 1 }}>Only this phone keeps it. Capsy does not send or receive money.</T></View>
      </Sheet>
      <Modal visible={camera} animationType="slide" onRequestClose={() => setCamera(false)}>
        <View style={{ flex: 1, backgroundColor: '#232526' }}>
          {camera && <CameraView style={StyleSheet.absoluteFill} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={({ data }) => { if (done.current || !data) return; done.current = true; setCamera(false); setTimeout(() => take(data), 350); }} />}
          <View style={[s.nav, { paddingTop: inset.top + 4 }]}>
            <Round icon="close" label="Close" color="#FFFFFF" bg={alpha('#5F6162', 0.8)} onPress={() => setCamera(false)} />
            <T t="headline" color="#FFFFFF" center style={{ flex: 1 }}>Scan the QR code</T>
            <View style={{ width: 44 }} />
          </View>
          <View pointerEvents="none" style={[s.center, { flex: 1, gap: 20, paddingBottom: inset.bottom + 40 }]}>
            <View style={{ width: 250, height: 250, borderRadius: 32, borderWidth: 4, borderColor: '#FFFFFF' }} />
            <T t="subStrong" color="#FFFFFF">Keep the whole code inside the frame</T>
          </View>
        </View>
      </Modal>
      <Sheet open={!!found} onClose={() => setFound(undefined)} title="Check your QR code" sub="Only the code is kept, not the picture.">
        {found && (
          <>
            <View style={{ alignSelf: 'center', padding: 16, borderRadius: 26, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: c.line }}><QrCode data={found} size={208} /></View>
            <View>
              <Row icon={info?.once ? 'warn' : 'checkCircle'} title={info?.once ? 'This looks like a one-time code' : info?.payment ? 'Payment code found' : 'QR code found'} sub={info?.once ? 'It may stop working after one payment' : info?.payment ? 'It can be used again and again' : 'It is not a standard payment code'} />
              <Field label="Name on the code" placeholder="Optional" value={name} onChangeText={setName} maxLength={30} last />
            </View>
            <Button label="Save QR code" onPress={save} />
          </>
        )}
      </Sheet>
    </>
  );
}
