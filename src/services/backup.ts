import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { categoryFor } from '@/domain/catalog';
import { dayKey } from '@/domain/dates';
import { type Data, walletLabel } from '@/domain/types';
import { upgrade } from '@/domain/upgrade';
import { snapshot, useStore } from '@/store';
import { withoutLocking } from './lock';

const send = (name: string, text: string, mimeType: string) =>
  withoutLocking(async () => {
    if (Platform.OS === 'web') {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([text], { type: mimeType }));
      a.download = name;
      a.click();
      return;
    }
    const file = new File(Paths.cache, name);
    if (file.exists) file.delete();
    file.create();
    file.write(text);
    try {
      await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: name });
    } finally {
      // The copy holds everything in plain text, so it does not stay behind.
      setTimeout(() => { if (file.exists) file.delete(); }, 60000);
    }
  });

/** Opens the share sheet with a PNG, where it can also be saved. */
export const shareImage = (name: string, base64: string) =>
  withoutLocking(async () => {
    const png = base64.replace(/^data:image\/png;base64,/, '').replace(/\s/g, '');
    if (Platform.OS === 'web') {
      const a = document.createElement('a');
      a.href = `data:image/png;base64,${png}`;
      a.download = name;
      a.click();
      return;
    }
    const file = new File(Paths.cache, name);
    if (file.exists) file.delete();
    file.create();
    file.write(png, { encoding: 'base64' });
    await Sharing.shareAsync(file.uri, { mimeType: 'image/png', dialogTitle: 'Share QR code' });
  });

export const saveBackup = async () => {
  await send(`capsy-backup-${dayKey(new Date())}.json`, JSON.stringify({ app: 'capsy', version: 1, savedAt: new Date().toISOString(), data: snapshot() }), 'application/json');
  useStore.getState().set({ lastBackup: new Date().toISOString() });
};

/** Quotes every value, and stops a spreadsheet from running text that looks like a formula. */
const cell = (v: string | number) => (typeof v === 'number' ? String(v) : `"${(/^[=+\-@\t\r]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`);
export const toCsv = (d: Data) => {
  const name = (id?: string) => { const w = d.wallets.find((x) => x.id === id); return w ? walletLabel(w) : ''; };
  const rows = d.entries.map((e) => [e.date, e.kind, e.title, categoryFor(e.category).name, e.amount, name(e.walletId), name(e.toWalletId), e.billId ? '' : (e.note ?? '')].map(cell).join(','));
  return ['Date,Type,Title,Category,Amount,Wallet,To wallet,Note', ...rows].join('\n');
};
export const exportEntries = () => send(`capsy-entries-${dayKey(new Date())}.csv`, `\uFEFF${toCsv(snapshot())}`, 'text/csv');

export const readBackup = (text: string): Data => {
  const { app, data } = JSON.parse(text) as { app?: string; data?: Data };
  const lists = [data?.wallets, data?.entries, data?.bills, data?.goals];
  const sound = data?.entries?.every((e) => typeof e.id === 'string' && Number.isFinite(e.amount) && !Number.isNaN(Date.parse(e.date))) && data.wallets?.every((w) => typeof w.id === 'string' && Number.isFinite(w.opening) && (!w.qr || (typeof w.qr.data === 'string' && w.qr.data.length > 0 && w.qr.data.length < 2900))) && data.bills?.every((b) => Array.isArray(b.paid) && Number.isFinite(b.amount)) && data.goals?.every((g) => Number.isFinite(g.target));
  if (app !== 'capsy' || !data?.settings || !lists.every(Array.isArray) || !sound) throw new Error('Not a Capsy backup');
  // The passcode and location permission belong to the phone, not to the backup. Photos are not in it either.
  const now = upgrade(data);
  return { ...now, wallets: now.wallets.map((w) => ({ ...w, logo: undefined })), goals: now.goals.map((g) => ({ ...g, photo: undefined })), settings: { ...now.settings, lock: false, onboarded: true, trips: { ...now.settings.trips, on: false } } };
};
export const pickBackup = () =>
  withoutLocking(async () => {
    const r = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', 'application/octet-stream'], copyToCacheDirectory: true });
    if (r.canceled) return null;
    const a = r.assets[0];
    if (Platform.OS === 'web') return readBackup(await a.file!.text());
    const file = new File(a.uri);
    try {
      return readBackup(await file.text());
    } finally {
      if (file.exists) file.delete();
    }
  });
