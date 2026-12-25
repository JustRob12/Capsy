import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import { distanceKm, routeKey, step, STAY_MS, STAY_RADIUS_KM, type Point, type TripState } from '@/domain/trips';
import { peso } from '@/domain/money';
import type { Trip } from '@/domain/types';
import { readAll, write } from '@/store/db';
import { useStore } from '@/store';
import { allowNotifications } from './reminders';

const TASK = 'capsy-trips';
const CHANNEL = 'trips';
const native = Platform.OS !== 'web';

const load = (): TripState => {
  const row = readAll().find((r) => r.kind === 'trip');
  return row ? JSON.parse(row.json) : {};
};
const save = (state: TripState) => write([{ kind: 'trip', id: 'state', json: JSON.stringify(state) }]);
export const forgetPlaces = () => write([{ kind: 'trip', id: 'state', json: null }]);

const placeName = async (p: Point) => {
  const [a] = await Location.reverseGeocodeAsync({ latitude: p.lat, longitude: p.lon }).catch(() => []);
  return { city: a?.city ?? a?.subregion ?? a?.region ?? undefined, area: a?.district ?? a?.street ?? a?.name ?? undefined };
};

/** The question is scheduled when the person seems to have arrived, and moves or goes away if they keep travelling. */
const ask = async (stay: Point, leftAt: number, to: Point) => {
  const { trips } = useStore.getState().settings;
  const id = `trip-${leftAt}`;
  await Notifications.cancelScheduledNotificationAsync(id).catch(() => {});
  if (!trips.on || distanceKm(stay, to) < trips.km) return;
  const [a, b] = await Promise.all([placeName(stay), placeName(to)]);
  const same = a.city === b.city;
  const from = (same ? a.area : a.city) ?? 'your last stop';
  const here = (same ? b.area : b.city) ?? 'a new place';
  const route = routeKey(from, here);
  if (trips.muted.includes(route)) return;
  const usual = trips.usual[route];
  const trip: Trip = { from, to: here, leftAt: new Date(leftAt).toISOString(), arrivedAt: new Date(to.at).toISOString() };
  const category = usual ? 'trip-usual' : 'trip-new';
  await Notifications.setNotificationCategoryAsync(category, [
    { identifier: 'amount', buttonTitle: 'Type the amount', textInput: { submitButtonTitle: 'Save', placeholder: 'Fare in pesos' } },
    ...(usual ? [{ identifier: 'usual', buttonTitle: 'Same as last time' }] : []),
    { identifier: 'none', buttonTitle: 'No cost', options: { opensAppToForeground: false } },
  ]);
  await Notifications.scheduleNotificationAsync({
    identifier: id,
    content: { title: 'How much was the fare?', body: `You went from ${from} to ${here}.${usual ? ` Last time it was ${peso(usual)}.` : ''}`, categoryIdentifier: category, data: { trip: JSON.stringify(trip), usual: usual ?? 0 } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(Math.max(Date.now() + 2000, to.at + STAY_MS)), channelId: CHANNEL },
  });
};

let queue: Promise<void> = Promise.resolve();
if (native)
  TaskManager.defineTask<{ locations: Location.LocationObject[] }>(TASK, async ({ data, error }) => {
    if (error || !data?.locations) return;
    queue = queue.then(async () => {
      const { trips } = useStore.getState().settings;
      let state = load();
      const before = state;
      for (const l of data.locations) state = step(state, { lat: l.coords.latitude, lon: l.coords.longitude, at: l.timestamp, accuracy: l.coords.accuracy }, trips.km).state;
      save(state);
      const { stay, maybe } = state;
      if (stay && maybe && (!before.maybe || distanceKm(before.maybe, maybe) > STAY_RADIUS_KM || before.stay?.at !== stay.at)) await ask(stay, state.leftAt ?? stay.at, maybe);
      // Back where they started without settling anywhere.
      else if (before.maybe && !maybe && before.stay?.at === stay?.at) await Notifications.cancelScheduledNotificationAsync(`trip-${before.leftAt}`).catch(() => {});
    }).catch((e) => console.warn('Trip check failed', e));
    await queue;
  });

export type Access = 'always' | 'using' | 'off';
export const tripAccess = async (): Promise<Access> => {
  if (!native) return 'always';
  if ((await Location.getBackgroundPermissionsAsync()).granted) return 'always';
  return (await Location.getForegroundPermissionsAsync()).granted ? 'using' : 'off';
};

export const startTrips = async (): Promise<Access> => {
  if (!native) {
    const { settings, set } = useStore.getState();
    set({ trips: { ...settings.trips, on: true } });
    return 'always';
  }
  await allowNotifications();
  if (!(await Location.requestForegroundPermissionsAsync()).granted) return 'off';
  if (!(await Location.requestBackgroundPermissionsAsync()).granted) return 'using';
  const { settings, set } = useStore.getState();
  set({ trips: { ...settings.trips, on: true } });
  await resumeTrips();
  return 'always';
};

/** Called on every start, because Android stops the watcher when the phone restarts. */
export const resumeTrips = async () => {
  if (!native || !useStore.getState().settings.trips.on || (await tripAccess()) !== 'always') return;
  if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Trip fares', importance: Notifications.AndroidImportance.HIGH });
  await Location.startLocationUpdatesAsync(TASK, {
    accuracy: Location.Accuracy.Balanced,
    distanceInterval: 250,
    timeInterval: 60000,
    pausesUpdatesAutomatically: false,
    showsBackgroundLocationIndicator: false,
    foregroundService: { notificationTitle: 'Trip fares is on', notificationBody: 'Capsy asks about the fare after you arrive.', notificationColor: '#EA5F00' },
  });
};
export const stopTrips = async () => {
  if (!native) return;
  if (await Location.hasStartedLocationUpdatesAsync(TASK).catch(() => false)) await Location.stopLocationUpdatesAsync(TASK);
  const waiting = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(waiting.filter((n) => n.identifier.startsWith('trip')).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));
  forgetPlaces();
};
