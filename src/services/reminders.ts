import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { nextDue, nextPayday, summarize } from '@/domain/budget';
import { addDays, dayKey, daysBetween, startOfDay } from '@/domain/dates';
import { peso } from '@/domain/money';
import { snapshot, useStore } from '@/store';
import { THEMES } from '@/theme';

const native = Platform.OS !== 'web';
const CHANNEL = 'reminders';

if (native)
  Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }) });

export const allowNotifications = async () => {
  if (!native) return true;
  if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Reminders', importance: Notifications.AndroidImportance.DEFAULT });
  const now = await Notifications.getPermissionsAsync();
  return now.granted || (now.canAskAgain && (await Notifications.requestPermissionsAsync()).granted);
};

const at = (d: Date, h: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), h);

/** What to send in the coming days. iPhone keeps at most 64 waiting, so the list stays well under that. */
export const planReminders = (now = new Date()) => {
  const data = snapshot();
  const { reminders } = data.settings;
  const sum = summarize(data, now);
  const list: { id: string; date: Date; title: string; body: string; url: string }[] = [];
  if (reminders.bills)
    for (const b of data.bills) {
      const due = nextDue(b, now);
      list.push({ id: `bill-${b.id}`, date: at(addDays(due, -2), 9), title: `${b.name} in 2 days`, body: `${peso(b.amount)} is already set aside.`, url: '/plan' });
    }
  if (reminders.daily)
    for (let i = 0; i <= Math.min(13, daysBetween(startOfDay(now), sum.period.end)); i++) {
      const day = addDays(now, i);
      const left = daysBetween(day, sum.period.end) + 1;
      list.push({ id: `daily-${dayKey(day)}`, date: at(day, 8), title: `${peso(Math.floor(Math.max(0, sum.left) / left))} for today`, body: `That keeps you on track for the ${left === 1 ? 'last day' : `${left} days`} before payday.`, url: '/home' });
    }
  if (reminders.log)
    for (let i = 0; i < 7; i++) {
      const day = addDays(now, i);
      if (i === 0 && data.entries.some((e) => e.kind === 'expense' && dayKey(new Date(e.date)) === dayKey(now))) continue;
      list.push({ id: `log-${dayKey(day)}`, date: at(day, 20), title: 'What did you spend today?', body: `Log it now and ${data.settings.capsule} stays up to date.`, url: '/add' });
    }
  if (reminders.recap) list.push({ id: 'recap', date: at(nextPayday(sum.period), 9), title: 'Payday recap', body: 'See how you did this cutoff.', url: '/recap' });
  return list.filter((r) => r.date > now).sort((a, b) => a.date.getTime() - b.date.getTime()).slice(0, 50);
};

let running: Promise<void> = Promise.resolve();
export const refreshReminders = () => {
  if (!native) return;
  running = running.then(async () => {
    const { settings } = useStore.getState();
    const waiting = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(waiting.filter((n) => !n.identifier.startsWith('trip')).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));
    if (!settings.onboarded || !(await Notifications.getPermissionsAsync()).granted) return;
    for (const r of planReminders())
      await Notifications.scheduleNotificationAsync({
        identifier: r.id,
        content: { title: r.title, body: r.body, data: { url: r.url }, color: THEMES[settings.theme].main },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.date, channelId: CHANNEL },
      });
  }).catch((e) => console.warn('Reminders were not updated', e));
};
