import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useIsFocused } from 'expo-router/react-navigation';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch as NativeSwitch, Text as NativeText, TextInput, View, type LayoutChangeEvent, type PressableProps, type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { FadeInDown, LinearTransition, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { providerFor } from '@/domain/catalog';
import { photoUri } from '@/services/photos';
import { alpha, TYPE, useColors, type Colors, type TypeName } from '@/theme';
import { Icon, type IconName } from './icon';
import { calm, QUICK, SOFT, SPRING } from '@/motion';
import { LOGOS } from './logos';

/** Items slide in one after another. Long lists stop adding delay so nothing feels slow. */
// The web preview takes entering items out of the page flow, so there they simply appear.
export const enter = (i = 0) => Platform.OS === 'web' ? undefined : calm(FadeInDown.delay(Math.min(i, 9) * 45)).withInitialValues({ opacity: 0, transform: [{ translateY: 14 }] });
export const layout = Platform.OS === 'web' ? undefined : calm(LinearTransition);

const native = Platform.OS !== 'web';
export const tap = () => native && Haptics.selectionAsync().catch(() => {});
export const bump = () => native && Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
export const cheer = () => native && Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
export const buzz = () => native && Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});

type ColorName = Exclude<keyof Colors, 'dark'>;
export function T({ t = 'body', c = 'ink', color, center, style, ...p }: TextProps & { t?: TypeName; c?: ColorName; color?: string; center?: boolean }) {
  const colors = useColors();
  // Large type grows less, so amounts still fit when the phone's text size is turned up.
  const max = t === 'display' ? 1.1 : t === 'large' || t === 'title' ? 1.25 : 1.4;
  return <NativeText maxFontSizeMultiplier={max} {...p} style={[TYPE[t] as TextStyle, { color: color ?? colors[c] }, center && { textAlign: 'center' }, style]} />;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
/** Every button shrinks a little under the finger and eases back. */
export function Press({ children, style, scale = 0.96, onPress, disabled, silent, ...p }: Omit<PressableProps, 'style' | 'children'> & { children?: ReactNode; style?: StyleProp<ViewStyle>; scale?: number; silent?: boolean }) {
  const s = useSharedValue(1);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPressIn={() => s.set(withSpring(scale, QUICK))}
      onPressOut={() => s.set(withSpring(1, SPRING))}
      onPress={(e) => {
        if (!silent) tap();
        onPress?.(e);
      }}
      {...p}
      style={[style, a]}>
      {children}
    </AnimatedPressable>
  );
}

export function Round({ icon, onPress, label, color, bg, size = 44 }: { icon: IconName; onPress?: () => void; label: string; color?: string; bg?: string; size?: number }) {
  const c = useColors();
  return (
    <Press onPress={onPress} accessibilityLabel={label} scale={0.88} hitSlop={6} style={[s.center, { width: size, height: size, borderRadius: size / 2, backgroundColor: bg ?? c.card }]}>
      <Icon name={icon} size={size * 0.42} color={color ?? c.ink} />
    </Press>
  );
}

export function Button({ label, onPress, kind = 'main', disabled, style }: { label: string; onPress?: () => void; kind?: 'main' | 'soft' | 'white' | 'quiet' | 'danger'; disabled?: boolean; style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  const bg = { main: c.main, soft: c.tint, white: '#FFFFFF', quiet: 'transparent', danger: c.overFill }[kind];
  const fg = { main: '#FFFFFF', soft: c.deep, white: c.dark ? '#232526' : c.deep, quiet: c.deep, danger: '#FFFFFF' }[kind];
  const o = useAnimatedStyle(() => ({ opacity: withTiming(disabled ? 0.45 : 1, { duration: 180 }) }));
  return (
    <Animated.View style={[o, style]}>
      <Press onPress={onPress} disabled={disabled} style={[s.button, { backgroundColor: bg }]}>
        <T t="headline" color={fg} numberOfLines={1}>{label}</T>
      </Press>
    </Animated.View>
  );
}

export function Card({ children, style, i, pad = 16 }: { children: ReactNode; style?: StyleProp<ViewStyle>; i?: number; pad?: number }) {
  const c = useColors();
  return (
    <Animated.View entering={i === undefined ? undefined : enter(i)} layout={layout} style={[{ backgroundColor: c.card, borderRadius: 26, padding: pad }, style]}>
      {children}
    </Animated.View>
  );
}

export function IconTile({ name, size = 42, color, bg }: { name: string; size?: number; color?: string; bg?: string }) {
  const c = useColors();
  return (
    <View style={[s.center, { width: size, height: size, borderRadius: size * 0.32, backgroundColor: bg ?? c.tint }]}>
      <Icon name={name} size={size * 0.44} color={color ?? c.main} />
    </View>
  );
}

export function ProviderTile({ provider, size = 42, light, logo }: { provider: string; size?: number; light?: boolean; logo?: string }) {
  const c = useColors();
  const picture = logo ? { uri: photoUri(logo) } : LOGOS[providerFor(provider).name];
  // A thin edge keeps a logo apart from a card or a row of the same color.
  if (picture) return <View style={{ width: size, height: size, borderRadius: size * 0.31, overflow: 'hidden', backgroundColor: '#FFFFFF', borderWidth: light ? 1.5 : StyleSheet.hairlineWidth, borderColor: light ? '#FFFFFF' : c.line }}><Image source={picture} style={{ flex: 1 }} contentFit="cover" /></View>;
  const p = providerFor(provider);
  const n = [...p.mark].length;
  return (
    <View style={[s.center, { width: size, height: size, borderRadius: size * 0.31, backgroundColor: light ? '#FFFFFF' : p.color }]}>
      <NativeText allowFontScaling={false} style={[TYPE.headline as TextStyle, { fontSize: size * (n >= 3 ? 0.3 : n === 2 ? 0.37 : 0.5), lineHeight: size * 0.62, letterSpacing: 0, color: light ? p.color : '#FFFFFF' }]}>{p.mark}</NativeText>
    </View>
  );
}

export function Row({ hint, icon, tile, title, sub, right, note, rightColor, onPress, onLongPress, last, chevron, children }: { /** Shown where the value goes while there is none. */ hint?: string; icon?: string; tile?: ReactNode; title: string; sub?: string; right?: string; note?: string; rightColor?: string; onPress?: () => void; onLongPress?: () => void; last?: boolean; chevron?: boolean; children?: ReactNode }) {
  const c = useColors();
  const lead = tile ?? (icon ? <IconTile name={icon} /> : null);
  const body = (
    <View style={s.row}>
      {lead}
      <View style={[s.rowBody, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.line }]}>
        <View style={{ flex: 1, gap: 1 }}>
          <T t={lead || sub ? 'headline' : 'body'} numberOfLines={1}>{title}</T>
          {!!sub && <T t="foot" c="slateDeep" numberOfLines={1}>{sub}</T>}
        </View>
        {!!hint && !right && <T c="slate">{hint}</T>}
        {(!!right || !!note) && (
          <View style={{ alignItems: 'flex-end', gap: 1 }}>
            {!!right && <T t="amount" color={rightColor}>{right}</T>}
            {!!note && <T t="foot" c="slateDeep">{note}</T>}
          </View>
        )}
        {children}
        {chevron && <Icon name="right" size={14} color={c.slate} />}
      </View>
    </View>
  );
  return onPress || onLongPress ? <Press scale={0.98} onPress={onPress} onLongPress={onLongPress}>{body}</Press> : body;
}

export function Toggle({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) {
  const c = useColors();
  return <NativeSwitch accessibilityLabel={label} value={value} onValueChange={(v) => { tap(); onChange(v); }} trackColor={{ true: c.main, false: c.dark ? '#4A4E51' : '#C9CBCC' }} thumbColor="#FFFFFF" ios_backgroundColor={c.dark ? '#4A4E51' : '#C9CBCC'} />;
}

/** The white pill slides to the chosen option. */
export function Segmented<V extends string>({ items, value, onChange, disabled, fit, onColor }: { items: { value: V; label: string }[]; value: V; onChange: (v: V) => void; disabled?: boolean; /** Gives longer words more room. */ fit?: boolean; /** On the orange part of Home. */ onColor?: boolean }) {
  const c = useColors();
  const [w, setW] = useState(0);
  const at = Math.max(0, items.findIndex((i) => i.value === value));
  // Every word gets the same space around it, whatever its length.
  const parts = items.map((i) => (fit ? i.label.length + 4.5 : 1));
  const all = parts.reduce((a, b) => a + b, 0);
  const each = ((w - 6) * parts[at]) / all;
  const x = ((w - 6) * parts.slice(0, at).reduce((a, b) => a + b, 0)) / all;
  const pill = useAnimatedStyle(() => ({ width: withSpring(each, SPRING), transform: [{ translateX: withSpring(x, SPRING) }] }));
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} accessibilityRole="tablist" style={{ height: 38, borderRadius: 19, padding: 3, backgroundColor: onColor ? alpha('#FFFFFF', 0.24) : c.line, flexDirection: 'row' }}>
      {w > 0 && <Animated.View style={[{ position: 'absolute', top: 3, left: 3, height: 32, borderRadius: 16, backgroundColor: onColor ? '#FFFFFF' : c.selected }, pill]} />}
      {items.map((i, n) => (
        <Pressable key={i.value} disabled={disabled} accessibilityRole="tab" accessibilityState={{ selected: i.value === value }} onPress={() => { if (i.value !== value) { tap(); onChange(i.value); } }} style={[s.center, { flex: parts[n] }]}>
          <T t={items.length > 4 ? 'footStrong' : 'subStrong'} c={i.value === value ? 'ink' : 'slateDeep'} color={onColor ? (i.value === value ? '#232526' : '#FFFFFF') : undefined} numberOfLines={1}>{i.label}</T>
        </Pressable>
      ))}
    </View>
  );
}

export function Chip({ label, on, onPress, icon, small, bg }: { small?: boolean; bg?: string; label: string; on?: boolean; onPress?: () => void; icon?: IconName }) {
  const c = useColors();
  const a = useAnimatedStyle(() => ({ backgroundColor: withTiming(on ? c.main : (bg ?? c.card), { duration: 200 }) }));
  return (
    <Press onPress={onPress} accessibilityState={{ selected: !!on }}>
      <Animated.View style={[{ height: small ? 32 : 38, borderRadius: 20, paddingHorizontal: small ? 13 : 15, flexDirection: 'row', alignItems: 'center', gap: 7 }, a]}>
        {icon && <Icon name={icon} size={15} color={on ? '#FFFFFF' : c.main} />}
        <T t="subStrong" color={on ? '#FFFFFF' : c.ink} numberOfLines={1} style={{ maxWidth: 180 }}>{label}</T>
      </Animated.View>
    </Press>
  );
}

const DIGITS = [...'0123456789'];
function Digit({ ch, style, height }: { ch: string; style: TextStyle; height: number }) {
  const y = useSharedValue(-Number(ch) * height);
  useEffect(() => { y.set(withSpring(-Number(ch) * height, SOFT)); }, [ch, height, y]);
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return (
    <View style={{ height, overflow: 'hidden' }}>
      <NativeText allowFontScaling={false} style={[style, { opacity: 0 }]}>{ch}</NativeText>
      <Animated.View style={[{ position: 'absolute', left: -4, right: -4, top: 0 }, a]}>
        {DIGITS.map((d) => <NativeText key={d} allowFontScaling={false} style={[style, { height, textAlign: 'center' }]}>{d}</NativeText>)}
      </Animated.View>
    </View>
  );
}
/** An amount whose digits roll to the new value. It shrinks to fit when the number is long. */
export function Rolling({ value, t = 'display', color, hidden, fit }: { value: string; t?: TypeName; color?: string; hidden?: boolean; fit?: number }) {
  const c = useColors();
  const shown = hidden ? '₱••••' : value;
  const base = TYPE[t] as { fontSize: number; lineHeight: number };
  const k = Math.min(1, (fit ?? 340) / (shown.length * base.fontSize * 0.58));
  const height = Math.round(base.lineHeight * k);
  const style = { ...(TYPE[t] as TextStyle), fontSize: base.fontSize * k, lineHeight: height, color: color ?? c.ink };
  return (
    <View accessible accessibilityLabel={hidden ? 'Amount hidden' : value} style={{ flexDirection: 'row', height }}>
      {[...shown].map((ch, i) => {
        const key = shown.length - i;
        return /\d/.test(ch) ? <Digit key={`d${key}`} ch={ch} style={style} height={height} /> : <NativeText key={`${ch}${key}`} allowFontScaling={false} style={style}>{ch}</NativeText>;
      })}
    </View>
  );
}

export function Bar({ value, color, bg, height = 8, delay = 0 }: { value: number; color: string; bg?: string; height?: number; delay?: number }) {
  const w = useSharedValue(0);
  useEffect(() => {
    const id = setTimeout(() => w.set(withSpring(Math.max(0, Math.min(1, value)), SOFT)), delay);
    return () => clearTimeout(id);
  }, [value, delay, w]);
  const a = useAnimatedStyle(() => ({ width: `${w.value * 100}%` }));
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: bg, overflow: 'hidden' }}>
      <Animated.View style={[{ height, borderRadius: height / 2, backgroundColor: color }, a]} />
    </View>
  );
}

export const TAB_SPACE = 104;

export function Screen({ children, title, left = 'left', onLeft, right, scroll = true, footer, tab, gap = 16, bg }: { children: ReactNode; title?: string; left?: IconName | null; onLeft?: () => void; right?: ReactNode; scroll?: boolean; footer?: ReactNode; tab?: boolean; gap?: number; bg?: string }) {
  const c = useColors();
  const inset = useSafeAreaInsets();
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const page = bg ?? c.page;
  const bottom = tab ? TAB_SPACE + inset.bottom : footer ? 16 : 24 + inset.bottom;
  return (
    <KeyboardAvoidingView behavior="padding" enabled={Platform.OS === 'android' && !tab} style={{ flex: 1, backgroundColor: page }}>
      {title !== undefined && !tab && (
        <View style={[s.nav, { paddingTop: inset.top + 4 }]}>
          {left ? <Round icon={left} label={left === 'close' ? 'Close' : 'Back'} onPress={onLeft ?? back} /> : <View style={{ width: 44, height: 44 }} />}
          <T t="headline" numberOfLines={1} style={{ flex: 1, textAlign: 'center' }} accessibilityRole="header">{title}</T>
          {right ?? <View style={{ width: 44 }} />}
        </View>
      )}
      {tab && title !== undefined && (
        <View style={[s.nav, { paddingTop: inset.top + 6, paddingHorizontal: 20 }]}>
          <T t="large" style={{ flex: 1 }} accessibilityRole="header">{title}</T>
          {right}
        </View>
      )}
      {scroll ? (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 4, paddingBottom: bottom, gap, flexGrow: 1 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" automaticallyAdjustKeyboardInsets>
          {children}
        </ScrollView>
      ) : (
        <View style={{ flex: 1, paddingHorizontal: 16, paddingTop: 4, paddingBottom: footer ? 12 : bottom, gap }}>{children}</View>
      )}
      {footer && <Animated.View entering={enter(6)} style={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: inset.bottom + 14, gap: 6 }}>{footer}</Animated.View>}
      {tab && <Fade color={page} height={TAB_SPACE + inset.bottom + 24} />}
    </KeyboardAvoidingView>
  );
}
export function Fade({ color, height }: { color: string; height: number }) {
  return <LinearGradient pointerEvents="none" colors={[alpha(color, 0), alpha(color, 0.94), color]} locations={[0, 0.55, 1]} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height }} />;
}

export function Section({ title, action, onAction, children, i }: { title: string; action?: string; onAction?: () => void; children: ReactNode; i?: number }) {
  return (
    <Animated.View entering={i === undefined ? undefined : enter(i)} layout={layout} style={{ gap: 8 }}>
      <View style={s.section}>
        <T t="title" accessibilityRole="header">{title}</T>
        {action && <Press onPress={onAction} hitSlop={10}><T t="subStrong" c="deep">{action}</T></Press>}
      </View>
      {children}
    </Animated.View>
  );
}

export function Field({ label, value, onChangeText, last, prefix, ...p }: TextInputProps & { label: string; last?: boolean; prefix?: string }) {
  const c = useColors();
  return (
    <View style={[s.field, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.line }]}>
      <T>{label}</T>
      <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center' }}>
        <TextInput accessibilityLabel={label} value={prefix && value ? prefix + value : value} onChangeText={onChangeText} placeholderTextColor={c.slate} selectionColor={c.main} maxFontSizeMultiplier={1.3} {...p} style={[(value ? TYPE.headline : TYPE.body) as TextStyle, { color: c.ink, textAlign: 'right', paddingVertical: 0, flex: 1, height: 44, lineHeight: undefined }]} />
      </View>
    </View>
  );
}

export function Empty({ icon, title, text, action, onAction }: { icon: IconName; title: string; text: string; action?: string; onAction?: () => void }) {
  return (
    <Card i={2} style={{ alignItems: 'center', gap: 10, paddingVertical: 28 }}>
      <IconTile name={icon} size={60} />
      <T t="title" center>{title}</T>
      <T t="sub" c="slateDeep" center>{text}</T>
      {action && <Button label={action} kind="soft" onPress={onAction} style={{ alignSelf: 'stretch', marginTop: 6 }} />}
    </Card>
  );
}

/** White status bar text for coloured screens, only while they are in front. */
export const LightStatus = () => (useIsFocused() ? <StatusBar style="light" animated /> : null);

export const useWidth = () => {
  const [w, set] = useState(0);
  return [w, (e: LayoutChangeEvent) => set(e.nativeEvent.layout.width)] as const;
};

export const s = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  button: { height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowBody: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 60 },
  nav: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingBottom: 8 },
  section: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 },
  field: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 50 },
});
