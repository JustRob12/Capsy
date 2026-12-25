import * as Notifications from 'expo-notifications';
import { router, type Href } from 'expo-router';
import { Platform } from 'react-native';
import { toast } from '@/components/overlays';
import { peso } from '@/domain/money';
import { routeKey } from '@/domain/trips';
import type { Trip } from '@/domain/types';
import { useStore } from '@/store';

/** The wallet used most lately, so a new entry starts with the likely one. */
export const usualWallet = () => {
  const { wallets, entries } = useStore.getState();
  const last = entries.find((e) => e.kind === 'expense' && !e.billId && wallets.some((w) => w.id === e.walletId));
  return last?.walletId ?? wallets.find((w) => !w.credit)?.id ?? wallets[0]?.id;
};

export const saveFare = (trip: Trip, amount: number, walletId: string) => {
  const s = useStore.getState();
  const ids = s.addEntries([{ kind: 'expense', title: `Fare to ${trip.to}`, amount, category: 'transport', walletId, trip, date: trip.arrivedAt }]);
  const { trips } = s.settings;
  s.set({ trips: { ...trips, usual: { ...trips.usual, [routeKey(trip.from, trip.to)]: amount } } });
  return ids;
};

const handle = (r: Notifications.NotificationResponse) => {
  Notifications.clearLastNotificationResponse();
  const data = r.notification.request.content.data as { trip?: string; usual?: number; url?: string };
  if (!useStore.getState().settings.onboarded) return;
  if (!data.trip) {
    if (data.url) router.navigate(data.url as Href);
    return;
  }
  Notifications.dismissNotificationAsync(r.notification.request.identifier).catch(() => {});
  if (r.actionIdentifier === 'none') return;
  const trip = JSON.parse(data.trip) as Trip;
  const typed = Number((r.userText ?? '').replace(/[^\d.]/g, ''));
  const amount = r.actionIdentifier === 'usual' ? data.usual : r.actionIdentifier === 'amount' ? typed : 0;
  const wallet = usualWallet();
  if (amount && wallet) {
    const ids = saveFare(trip, amount, wallet);
    toast(`${peso(amount)} fare saved`, () => useStore.getState().removeEntries(ids));
  } else router.push({ pathname: '/add', params: { trip: data.trip } });
};

let last = '';
export const listenForAnswers = () => {
  if (Platform.OS === 'web') return () => {};
  // The same answer can arrive both ways when it opens the app.
  const once = (r: Notifications.NotificationResponse) => {
    const id = `${r.notification.request.identifier}${r.notification.date}${r.actionIdentifier}`;
    if (id === last) return;
    last = id;
    handle(r);
  };
  const first = Notifications.getLastNotificationResponse();
  if (first) once(first);
  const sub = Notifications.addNotificationResponseReceivedListener(once);
  return () => sub.remove();
};
