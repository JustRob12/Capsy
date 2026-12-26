import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EntryRow } from '@/components/entry-row';
import { Icon } from '@/components/icon';
import { toast } from '@/components/overlays';
import { GoalWalletSheet } from '@/components/pickers';
import { Sheet } from '@/components/sheet';
import { Bar, Button, Card, enter, LightStatus, Press, ProviderTile, Rolling, Round, Row, s, Screen, Section, T } from '@/components/ui';
import { balance, goalBalance } from '@/domain/budget';
import { longDate } from '@/domain/dates';
import { peso } from '@/domain/money';
import { ALL_WALLETS, walletLabel } from '@/domain/types';
import { photoUri, pickPhoto } from '@/services/photos';
import { useStore } from '@/store';
import { useColors } from '@/theme';

export default function GoalDetail() {
  const c = useColors();
  const inset = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { goals, entries, wallets } = useStore();
  const [sheet, setSheet] = useState<'add' | 'wallet'>();
  const shut = () => setSheet(undefined);
  const y = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => { y.set(e.contentOffset.y); });
  const hero = useAnimatedStyle(() => ({ transform: [{ translateY: interpolate(y.value, [-200, 0, 300], [-100, 0, 110], Extrapolation.CLAMP) }, { scale: interpolate(y.value, [-200, 0], [1.7, 1], Extrapolation.CLAMP) }] }));
  const g = goals.find((x) => x.id === id);
  if (!g) return <Screen title="Goal"><T center c="slateDeep">This goal was deleted.</T></Screen>;
  const have = Math.max(0, goalBalance(g, wallets, entries));
  const all = g.walletId === ALL_WALLETS;
  const wallet = wallets.find((w) => w.id === g.walletId);
  const share = Math.min(1, have / g.target);
  const latest = entries.filter((e) => (all ? e.kind !== 'transfer' : e.walletId === g.walletId || e.toWalletId === g.walletId)).slice(0, 4);
  const tall = 262 + inset.top;
  const photo = async () => { try { const p = await pickPhoto(); if (p) useStore.getState().updateGoal(id, { photo: p }); } catch { toast('That photo could not be added'); } };
  return (
    <View style={{ flex: 1, backgroundColor: c.page }}>
      <LightStatus />
      <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>
        <View style={{ height: tall }}>
          <Animated.View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }, hero]}>
            {g.photo ? <Image source={{ uri: photoUri(g.photo) }} style={{ flex: 1 }} contentFit="cover" transition={300} /> : (
              <LinearGradient colors={[c.dark ? c.main : c.deep, c.main]} style={{ flex: 1 }}><View style={{ position: 'absolute', right: -14, bottom: 6, opacity: 0.22 }}><Icon name={g.icon} size={190} color="#FFFFFF" /></View></LinearGradient>
            )}
            {g.photo && <LinearGradient colors={['rgba(0,0,0,0.35)', 'rgba(0,0,0,0.05)', 'rgba(0,0,0,0.72)']} locations={[0, 0.4, 1]} style={StyleSheet.absoluteFill} />}
          </Animated.View>
          <Animated.View entering={enter(1)} style={{ position: 'absolute', left: 20, right: 20, bottom: 18 }}><T t="headline" color="#FFFFFF" numberOfLines={1}>{g.name}</T><Rolling value={peso(have)} color="#FFFFFF" fit={330} /><T t="subStrong" color="#FFFFFF">of {peso(g.target)} in {all ? 'all wallets' : (wallet?.name ?? 'no wallet')}</T></Animated.View>
        </View>
        <View style={{ padding: 16, gap: 16, backgroundColor: c.page }}>
          <Card i={2} style={{ gap: 12 }}>
            <Bar value={share} height={28} color={c.main} bg={c.tint} delay={250} />
            <View style={s.between}><T t="headline">{have >= g.target ? 'You made it' : `${Math.floor(share * 100)}% there`}</T><T t="sub" c="slateDeep">{have >= g.target ? 'Goal reached' : `${peso(g.target - have)} to go`}</T></View>
          </Card>
          <Card i={3} pad={0}>
            <View style={[s.between, { paddingHorizontal: 16, paddingTop: 14 }]}><T t="headline">{all ? 'All wallets' : 'Wallet'}</T><Press hitSlop={12} onPress={() => setSheet('wallet')}><T t="subStrong" c="deep">Change</T></Press></View>
            <View style={{ paddingHorizontal: 16, paddingBottom: 4 }}>
              {all ? wallets.map((w, i) => <Row key={w.id} title={walletLabel(w)} right={peso(balance(w, entries))} last={i === wallets.length - 1} />)
                : wallet && <Row tile={<ProviderTile provider={wallet.provider} logo={wallet.logo} />} title={walletLabel(wallet)} sub={wallet.provider === 'Cash' ? 'On hand' : `${wallet.provider}${wallet.last4 ? ` •••• ${wallet.last4}` : ''}`} right={peso(balance(wallet, entries))} last onPress={() => router.push(`/wallet/${wallet.id}`)} />}
            </View>
          </Card>
          {latest.length > 0 && (
            <Section i={4} title="Latest changes">
              <Card pad={4} style={{ paddingHorizontal: 16 }}>{latest.map((e, i) => <EntryRow key={e.id} entry={e} walletId={all ? undefined : g.walletId} sub={longDate(new Date(e.date))} last={i === latest.length - 1} />)}</Card>
            </Section>
          )}
        </View>
      </Animated.ScrollView>
      <View style={[s.between, { position: 'absolute', left: 16, right: 16, top: inset.top + 4, gap: 8 }]}>
        <Round icon="left" label="Back" bg="#FFFFFF" color="#232526" onPress={() => (router.canGoBack() ? router.back() : router.replace('/plan'))} />
        <View style={{ flex: 1 }} />
        {!g.photo && <Press onPress={photo} style={[s.row, { gap: 8, height: 44, borderRadius: 22, paddingHorizontal: 16, backgroundColor: '#FFFFFF' }]}><Icon name="camera" size={17} color={c.main} /><T t="subStrong" color={c.dark ? '#232526' : c.deep}>Add a photo</T></Press>}
        <Round icon="pencil" label="Edit goal" bg="#FFFFFF" color="#232526" onPress={() => router.push({ pathname: '/goal/new', params: { id } })} />
      </View>
      {have < g.target && <Animated.View entering={enter(4)} style={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: inset.bottom + 14 }}><Button label="Add money" onPress={() => setSheet('add')} /></Animated.View>}
      <Sheet open={sheet === 'add'} onClose={shut} title="Add money" sub={all ? 'Any money that comes in counts toward this goal.' : `It goes into ${wallet ? walletLabel(wallet) : 'your wallet'}, and the goal follows.`}>
        <View>
          <Row icon="plus" title="Log money that came in" sub="Pay, a gift or anything extra" chevron last={all || wallets.length < 2} onPress={() => { shut(); router.push({ pathname: '/add', params: { kind: 'income', ...(wallet && { walletId: wallet.id }) } }); }} />
          {wallet && wallets.length > 1 && <Row icon="swap" title="Move it from another wallet" sub="Your total stays the same" chevron last onPress={() => { shut(); router.push({ pathname: '/transfer', params: { to: wallet.id } }); }} />}
        </View>
      </Sheet>
      <GoalWalletSheet open={sheet === 'wallet'} onClose={shut} value={g.walletId} goalId={g.id} onPick={(walletId) => { useStore.getState().updateGoal(id, { walletId }); toast('The goal follows this wallet now'); }} />
    </View>
  );
}
