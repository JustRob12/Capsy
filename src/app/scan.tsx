import { CameraView, useCameraPermissions } from 'expo-camera';
import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Image, Linking, Platform, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeOut, useAnimatedStyle, useSharedValue, withRepeat, withSpring, withTiming, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { toast } from '@/components/overlays';
import { DateSheet, InputSheet, WalletSheet } from '@/components/pickers';
import { Sheet } from '@/components/sheet';
import { bump, Button, buzz, cheer, Chip, enter, Press, Round, Row, s, T, LightStatus } from '@/components/ui';
import { CATEGORIES, categoryFor } from '@/domain/catalog';
import { clock, dayKey, fromKey, shortDate } from '@/domain/dates';
import { walletLabel } from '@/domain/types';
import { peso, toNumber } from '@/domain/money';
import type { Receipt } from '@/domain/parse';
import { withoutLocking } from '@/services/lock';
import { readReceipt } from '@/services/ocr';
import { usualWallet } from '@/services/responses';
import { useNow, useStore } from '@/store';
import { calm, SPRING } from '@/motion';
import { alpha, useColors } from '@/theme';

const CORNERS = [{ left: 0, top: 0, borderLeftWidth: 4, borderTopWidth: 4, borderTopLeftRadius: 22 }, { right: 0, top: 0, borderRightWidth: 4, borderTopWidth: 4, borderTopRightRadius: 22 }, { left: 0, bottom: 0, borderLeftWidth: 4, borderBottomWidth: 4, borderBottomLeftRadius: 22 }, { right: 0, bottom: 0, borderRightWidth: 4, borderBottomWidth: 4, borderBottomRightRadius: 22 }];

export default function Scan() {
  const c = useColors();
  const inset = useSafeAreaInsets();
  const now = useNow();
  const wallets = useStore((x) => x.wallets);
  const [permission, ask] = useCameraPermissions();
  const camera = useRef<CameraView>(null);
  const [torch, setTorch] = useState(false);
  const [photo, setPhoto] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const [r, setR] = useState<Receipt>();
  const [walletId, setWalletId] = useState(usualWallet());
  const [sub, setSub] = useState<'wallet' | 'date' | 'total' | 'items' | 'category'>();
  const [frame, setFrame] = useState(0);
  const asked = useRef(false);
  useEffect(() => { if (permission && !permission.granted && permission.canAskAgain && !asked.current) { asked.current = true; withoutLocking(ask); } }, [permission, ask]);
  const zoom = useSharedValue(1);
  const line = useSharedValue(0);
  useEffect(() => {
    zoom.set(withSpring(busy ? 0.96 : 1, SPRING));
    line.set(busy ? withRepeat(withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.quad) }), -1, true) : 0);
  }, [busy, zoom, line]);
  const box = useAnimatedStyle(() => ({ transform: [{ scale: zoom.value }] }));
  const beam = useAnimatedStyle(() => ({ transform: [{ translateY: line.value * Math.max(0, frame - 6) }] }));
  const wallet = wallets.find((w) => w.id === walletId) ?? wallets[0];
  const date = r?.date ?? now;

  const drop = (uri?: string) => { if (uri && Platform.OS !== 'web') { const f = new File(uri); if (f.exists) f.delete(); } };
  const read = async (uri: string) => {
    setPhoto(uri);
    setBusy(true);
    setProblem('');
    try {
      const found = await readReceipt(uri);
      if (found) { cheer(); setR(found); }
      else { buzz(); setProblem('No total was found. Move closer, keep it flat, and try again.'); }
    } catch {
      buzz();
      setProblem(Platform.OS === 'web' ? 'Receipts can be read only in the phone app.' : 'This photo could not be read. Try again in better light.');
    } finally {
      setBusy(false);
    }
  };
  const snap = async () => {
    if (busy) return;
    bump();
    try {
      const p = await camera.current?.takePictureAsync({ quality: 0.8 });
      if (p) await read(p.uri);
    } catch { setProblem('The camera is not ready yet. Try again.'); }
  };
  const choose = async () => {
    const p = await withoutLocking(() => ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9 }));
    if (!p.canceled) read(p.assets[0].uri);
  };
  const reset = () => { drop(photo); setPhoto(undefined); setR(undefined); setSub(undefined); setProblem(''); };
  const leave = () => { drop(photo); if (router.canGoBack()) router.back(); else router.replace('/home'); };
  const save = () => {
    if (!r || !wallet) return;
    const when = new Date(date);
    if (!r.date || (when.getHours() === 0 && when.getMinutes() === 0)) when.setHours(now.getHours(), now.getMinutes());
    const ids = useStore.getState().addEntries([{ kind: 'expense', title: r.store || categoryFor(r.category).name, amount: r.total, category: r.category, walletId: wallet.id, date: when.toISOString() }]);
    cheer();
    toast(`${peso(r.total)} saved`, () => useStore.getState().removeEntries(ids));
    setR(undefined);
    leave();
  };
  const denied = permission && !permission.granted;
  return (
    <View style={{ flex: 1, backgroundColor: '#232526' }}>
      <LightStatus />
      {photo ? <Animated.View entering={FadeIn} style={StyleSheet.absoluteFill}><Image source={{ uri: photo }} style={{ flex: 1 }} resizeMode="cover" /></Animated.View>
        : permission?.granted && <CameraView ref={camera} style={StyleSheet.absoluteFill} facing="back" enableTorch={torch} />}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(20,21,22,0.28)' }]} />
      <View style={[s.nav, { paddingTop: inset.top + 4 }]}>
        <Round icon="close" label="Close" color="#FFFFFF" bg={alpha('#5F6162', 0.8)} onPress={leave} />
        <T t="headline" color="#FFFFFF" center style={{ flex: 1 }}>{busy ? 'Reading' : photo ? 'Your receipt' : 'Hold steady'}</T>
        <Round icon="torch" label="Light" color={torch ? '#232526' : '#FFFFFF'} bg={torch ? '#FFFFFF' : alpha('#5F6162', 0.8)} onPress={() => setTorch(!torch)} />
      </View>
      <Animated.View onLayout={(e) => setFrame(e.nativeEvent.layout.height)} style={[{ flex: 1, marginHorizontal: 40, marginVertical: 16 }, box]}>
        {CORNERS.map((x, i) => <Animated.View key={i} entering={calm(ZoomIn.delay(i * 60))} style={[{ position: 'absolute', width: 44, height: 44, borderColor: '#FFFFFF' }, x]} />)}
        {busy && <Animated.View entering={FadeIn} exiting={FadeOut} style={[{ position: 'absolute', left: 8, right: 8, top: 0, height: 4, borderRadius: 2, backgroundColor: c.soft, boxShadow: `0 0 18px 4px ${alpha(c.main, 0.8)}` }, beam]} />}
        {denied && (
          <View style={[s.center, { flex: 1, gap: 14, padding: 20 }]}>
            <T t="title" color="#FFFFFF" center>Capsy needs your camera to read receipts</T>
            <T t="sub" color="#FFFFFF" center>The photo is read on this phone and never sent anywhere.</T>
            <Button kind="white" label={permission.canAskAgain ? 'Allow camera' : 'Open settings'} style={{ alignSelf: 'stretch' }} onPress={() => (permission.canAskAgain ? withoutLocking(ask) : Linking.openSettings())} />
          </View>
        )}
      </Animated.View>
      {!!problem && <Animated.View entering={enter(0)} style={{ paddingHorizontal: 32, paddingBottom: 12 }}><T t="subStrong" color="#FFFFFF" center>{problem}</T></Animated.View>}
      <View style={[s.between, { paddingHorizontal: 36, paddingBottom: inset.bottom + 26 }]}>
        <Round size={56} icon="photo" label="Choose a photo" color="#FFFFFF" bg={alpha('#5F6162', 0.8)} onPress={choose} />
        {photo && !busy ? (
          <Button kind="white" label="Try again" onPress={reset} style={{ width: 150 }} />
        ) : (
          <Press silent scale={0.86} disabled={!permission?.granted || busy} onPress={snap} accessibilityLabel="Take a photo" style={[s.center, { width: 84, height: 84, borderRadius: 42, borderWidth: 4, borderColor: '#FFFFFF', opacity: permission?.granted && !busy ? 1 : 0.4 }]}><View style={{ width: 66, height: 66, borderRadius: 33, backgroundColor: '#FFFFFF' }} /></Press>
        )}
        <Round size={56} icon="pencil" label="Type it instead" color="#FFFFFF" bg={alpha('#5F6162', 0.8)} onPress={() => router.replace('/add')} />
      </View>
      <Sheet open={!!r && !sub} onClose={reset} title={r?.store || 'Your receipt'} sub={r?.items.length ? `${r.items.length} ${r.items.length === 1 ? 'item' : 'items'} read from your receipt` : 'Check the total before saving'}>
        {r && (
          <>
            <View>
              <Row icon={categoryFor(r.category).icon} title={categoryFor(r.category).name} sub="Category" right={peso(r.total)} note="Total" onPress={() => setSub('category')} />
              <Row icon="card" title={wallet ? walletLabel(wallet) : 'Add a wallet first'} sub="Paid from" right={shortDate(date)} note={clock(date)} last onPress={() => setSub('wallet')} />
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <Press onPress={() => setSub('total')}><T t="subStrong" c="deep" style={{ padding: 6 }}>Fix total</T></Press>
              <Press onPress={() => setSub('date')}><T t="subStrong" c="deep" style={{ padding: 6 }}>Change date</T></Press>
              {r.items.length > 0 && <Press onPress={() => setSub('items')}><T t="subStrong" c="deep" style={{ padding: 6 }}>See items</T></Press>}
            </View>
            <Button label={`Save ${peso(r.total)} expense`} disabled={!wallet || !r.total} onPress={save} />
          </>
        )}
      </Sheet>
      <Sheet open={sub === 'category'} onClose={() => setSub(undefined)} title="Category"><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{CATEGORIES.map((x) => <Chip key={x.id} label={x.name} on={x.id === r?.category} onPress={() => { if (r) setR({ ...r, category: x.id }); setSub(undefined); }} />)}</View></Sheet>
      <Sheet open={sub === 'items'} onClose={() => setSub(undefined)} title="Items on the receipt"><ScrollView style={{ maxHeight: 360 }}>{r?.items.map((x, i) => <Row key={i} title={x.name} right={peso(x.amount)} last={i === r.items.length - 1} />)}</ScrollView></Sheet>
      <WalletSheet open={sub === 'wallet'} onClose={() => setSub(undefined)} value={wallet?.id} onPick={setWalletId} title="Paid from" />
      <DateSheet open={sub === 'date'} onClose={() => setSub(undefined)} value={dayKey(date)} onPick={(k) => r && setR({ ...r, date: fromKey(k) })} />
      <InputSheet open={sub === 'total'} onClose={() => setSub(undefined)} money title="What is the total?" value={r ? String(r.total) : ''} onSave={(v) => r && toNumber(v) && setR({ ...r, total: toNumber(v) })} />
    </View>
  );
}
