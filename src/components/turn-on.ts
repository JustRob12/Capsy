import { Linking } from 'react-native';
import { withoutLocking } from '@/services/lock';
import { allowNotifications, refreshReminders } from '@/services/reminders';
import { confirm } from './overlays';

/** Asks the phone for permission, and points to its settings when it can no longer ask. */
export const turnOnNotifications = async () => {
  if (await withoutLocking(allowNotifications)) {
    refreshReminders();
    return true;
  }
  if (await confirm({ type: 'confirm', icon: 'bell', title: 'Notifications are off', message: 'Allow notifications for Capsy in your phone settings to get reminders.', yes: 'Open settings', no: 'Not now' })) Linking.openSettings();
  return false;
};
