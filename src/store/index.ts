import { useMemo, useSyncExternalStore } from 'react';
import { create } from 'zustand';
import { paydayEntries, summarize } from '../domain/budget';
import { dayKey } from '../domain/dates';
import { defaultSettings, emptyData, sampleData } from '../domain/sample';
import type { Bill, Data, Entry, Goal, Settings, Wallet } from '../domain/types';
import { readAll, write, type Change } from './db';

const LISTS = ['wallets', 'entries', 'bills', 'goals'] as const;
type List = (typeof LISTS)[number];

export const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 9)}`;
const newest = (a: Entry, b: Entry) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0);

const load = (): Data => {
  const data = emptyData();
  for (const row of readAll()) {
    if (row.kind === 'settings') {
      const s = JSON.parse(row.json) as Settings;
      data.settings = { ...defaultSettings, ...s, reminders: { ...defaultSettings.reminders, ...s.reminders }, trips: { ...defaultSettings.trips, ...s.trips } };
    } else if ((LISTS as readonly string[]).includes(row.kind)) (data[row.kind as List] as unknown[]).push(JSON.parse(row.json));
  }
  data.entries.sort(newest);
  data.wallets.sort((a, b) => (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0));
  return data;
};

type Actions = {
  set: (patch: Partial<Settings>) => void;
  addWallet: (w: Omit<Wallet, 'id' | 'createdAt'>) => string;
  updateWallet: (id: string, patch: Partial<Wallet>) => void;
  removeWallet: (id: string) => void;
  addEntries: (list: (Omit<Entry, 'id' | 'date'> & { date?: string })[]) => string[];
  updateEntry: (id: string, patch: Partial<Entry>) => void;
  removeEntries: (ids: string[]) => void;
  saveBill: (b: Omit<Bill, 'id' | 'paid'> & { id?: string }) => void;
  removeBill: (id: string) => void;
  payBill: (id: string, due: Date) => void;
  addGoal: (g: Omit<Goal, 'id' | 'createdAt'>) => string;
  updateGoal: (id: string, patch: Partial<Goal>) => void;
  removeGoal: (id: string) => void;
  catchUp: (now?: Date) => void;
  replace: (data: Data) => void;
  useSample: () => void;
  clear: () => void;
};

export const useStore = create<Data & Actions>()((set, get) => ({
  ...load(),
  set: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
  addWallet: (w) => {
    const id = newId();
    set((s) => ({ wallets: [...s.wallets, { ...w, id, createdAt: new Date().toISOString() }] }));
    return id;
  },
  updateWallet: (id, patch) => set((s) => ({ wallets: s.wallets.map((w) => (w.id === id ? { ...w, ...patch } : w)) })),
  removeWallet: (id) =>
    set((s) => {
      const wallets = s.wallets.filter((w) => w.id !== id);
      const other = wallets[0]?.id ?? '';
      return {
        wallets,
        // A transfer still changed the other wallet, so it stays there as money in or out.
        entries: s.entries.flatMap((e) => {
          if (e.kind === 'transfer' && e.walletId === id && e.toWalletId !== id) return [{ ...e, kind: 'income' as const, category: 'savings' as const, walletId: e.toWalletId!, toWalletId: undefined }];
          if (e.kind === 'transfer' && e.toWalletId === id) return [{ ...e, toWalletId: undefined }];
          return e.walletId === id ? [] : [e];
        }),
        bills: s.bills.map((b) => (b.walletId === id ? { ...b, walletId: other } : b)),
        goals: s.goals.map((g) => (g.walletId === id ? { ...g, walletId: other } : g)),
        settings: s.settings.payWalletId === id ? { ...s.settings, payWalletId: other || undefined } : s.settings,
      };
    }),
  addEntries: (list) => {
    const made = list.map((e) => ({ ...e, id: newId(), date: e.date ?? new Date().toISOString() }));
    set((s) => ({ entries: [...made, ...s.entries].sort(newest) }));
    return made.map((e) => e.id);
  },
  updateEntry: (id, patch) => set((s) => ({ entries: s.entries.map((e) => (e.id === id ? { ...e, ...patch } : e)).sort(newest) })),
  removeEntries: (ids) =>
    set((s) => {
      const gone = s.entries.filter((e) => ids.includes(e.id));
      return {
        entries: s.entries.filter((e) => !ids.includes(e.id)),
        bills: s.bills.map((b) => {
          const mine = gone.filter((e) => e.billId === b.id);
          return mine.length ? { ...b, paid: b.paid.filter((k) => !mine.some((e) => (e.note ?? dayKey(new Date(e.date))) === k)) } : b;
        }),
      };
    }),
  saveBill: (b) => set((s) => ({ bills: b.id ? s.bills.map((x) => (x.id === b.id ? { ...x, ...b, id: x.id } : x)) : [...s.bills, { ...b, id: newId(), paid: [], from: dayKey(new Date()) }] })),
  removeBill: (id) => set((s) => ({ bills: s.bills.filter((b) => b.id !== id), entries: s.entries.map((e) => (e.billId === id ? { ...e, billId: 'removed' } : e)) })),
  payBill: (id, due) => {
    const bill = get().bills.find((b) => b.id === id);
    const key = dayKey(due);
    if (!bill || bill.paid.includes(key)) return;
    set((s) => ({ bills: s.bills.map((b) => (b.id === id ? { ...b, paid: [...b.paid, key] } : b)) }));
    // The due date goes in the note, so deleting the payment can mark the bill unpaid again.
    get().addEntries([{ kind: 'expense', title: bill.name, amount: bill.amount, category: 'bills', walletId: bill.walletId, billId: id, note: key }]);
  },
  addGoal: (g) => {
    const id = newId();
    set((s) => ({ goals: [...s.goals, { ...g, id, createdAt: new Date().toISOString() }] }));
    return id;
  },
  updateGoal: (id, patch) => set((s) => ({ goals: s.goals.map((g) => (g.id === id ? { ...g, ...patch } : g)) })),
  // Deposits are dropped with the goal, which puts the money back in the wallet it came from.
  removeGoal: (id) => set((s) => ({ goals: s.goals.filter((g) => g.id !== id), entries: s.entries.filter((e) => e.goalId !== id) })),
  catchUp: (now = new Date()) => {
    const s = get();
    if (!s.settings.onboarded) return;
    const { entries, done } = paydayEntries(s, now, newId);
    if (done.length) set({ entries: [...entries, ...s.entries].sort(newest), settings: { ...s.settings, paydaysDone: [...s.settings.paydaysDone, ...done].slice(-120) } });
  },
  replace: (data) => set({ ...data, entries: [...data.entries].sort(newest) }),
  useSample: () => {
    const { look, theme, lock } = get().settings;
    const data = sampleData(new Date());
    set({ ...data, entries: data.entries.sort(newest), settings: { ...data.settings, look, theme, lock } });
  },
  clear: () => set(emptyData()),
}));

// Only what changed is written, so saving stays fast as the history grows.
useStore.subscribe((s, before) => {
  const changes: Change[] = [];
  if (s.settings !== before.settings) changes.push({ kind: 'settings', id: 'main', json: JSON.stringify(s.settings) });
  for (const kind of LISTS) {
    if (s[kind] === before[kind]) continue;
    const old = new Map((before[kind] as { id: string }[]).map((x) => [x.id, x]));
    for (const x of s[kind] as { id: string }[]) {
      if (old.get(x.id) !== x) changes.push({ kind, id: x.id, json: JSON.stringify(x) });
      old.delete(x.id);
    }
    for (const id of old.keys()) changes.push({ kind, id, json: null });
  }
  if (changes.length) write(changes);
});

export const snapshot = (): Data => {
  const { wallets, entries, bills, goals, settings } = useStore.getState();
  return { wallets, entries, bills, goals, settings };
};

/** The current minute, shared by every screen. A new day refreshes them all. */
let now = new Date();
const listeners = new Set<() => void>();
export const refreshNow = () => {
  const next = new Date();
  if (dayKey(next) !== dayKey(now)) useStore.getState().catchUp(next);
  now = next;
  listeners.forEach((l) => l());
};
setInterval(refreshNow, 60000);
export const useNow = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => now,
    () => now,
  );

export const useData = (): Data => {
  const wallets = useStore((s) => s.wallets);
  const entries = useStore((s) => s.entries);
  const bills = useStore((s) => s.bills);
  const goals = useStore((s) => s.goals);
  const settings = useStore((s) => s.settings);
  return useMemo(() => ({ wallets, entries, bills, goals, settings }), [wallets, entries, bills, goals, settings]);
};
export const useSummary = () => {
  const data = useData();
  const now = useNow();
  return useMemo(() => summarize(data, now), [data, now]);
};
