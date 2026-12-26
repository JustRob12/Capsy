import { useMemo, useSyncExternalStore } from 'react';
import { create } from 'zustand';
import { balances, editJob, mainJob, partOfPay, paydayEntries, periodFor, summarize } from '../domain/budget';
import { setPresets } from '../domain/catalog';
import { dayKey } from '../domain/dates';
import { peso } from '../domain/money';
import { emptyData, sampleData } from '../domain/sample';
import { markDay, streakOf } from '../domain/streak';
import { ALL_WALLETS, type Bill, type Data, type Entry, type Goal, type Job, type Preset, type Settings, type Wallet } from '../domain/types';
import { upgrade } from '../domain/upgrade';
import { readAll, write, type Change } from './db';

const LISTS = ['wallets', 'entries', 'bills', 'goals'] as const;
type List = (typeof LISTS)[number];

export const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 9)}`;
const newest = (a: Entry, b: Entry) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0);

const load = (): Data => {
  const saved = emptyData();
  for (const row of readAll()) {
    if (row.kind === 'settings') saved.settings = JSON.parse(row.json) as Settings;
    else if ((LISTS as readonly string[]).includes(row.kind)) (saved[row.kind as List] as unknown[]).push(JSON.parse(row.json));
  }
  const data = upgrade(saved);
  if (data.settings.hideBalances) data.settings.hidden = true;
  setPresets(data.settings.presets, data.settings.incomePresets);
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
  saveJob: (job: Job) => void;
  /** Changes the details of a saved job. */
  editJob: (form: Job) => void;
  removeJob: (id: string) => void;
  savePreset: (p: Preset) => void;
  removePreset: (id: string) => void;
  updateGoal: (id: string, patch: Partial<Goal>) => void;
  removeGoal: (id: string) => void;
  catchUp: (now?: Date) => void;
  replace: (data: Data) => void;
  useSample: () => void;
  clear: () => void;
};

const active = (s: Settings): Settings => ({ ...s, ...markDay(s, new Date()) });
/** A main job whose pay for this cutoff was never recorded only counts for the days that are left. */
const joined = (s: Settings, jobs: Job[], entries: Entry[]) => {
  const job = mainJob({ jobs });
  if (!job.id || job.id === mainJob(s).id) return s.carried;
  const now = new Date();
  const part = partOfPay(job, now);
  const { start } = periodFor(now, job);
  const paid = entries.some((e) => e.jobId === job.id && new Date(e.date) >= start);
  return paid || part.key in s.carried ? s.carried : { ...s.carried, [part.key]: part.amount };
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
        bills: s.bills.map((b) => (b.walletId === id ? { ...b, walletId: '' } : b)),
        goals: s.goals.map((g) => (g.walletId === id ? { ...g, walletId: ALL_WALLETS } : g)),
        settings: { ...s.settings, jobs: s.settings.jobs.map((j) => (j.walletId === id ? { ...j, walletId: other || undefined } : j)) },
      };
    }),
  addEntries: (list) => {
    const made = list.map((e) => ({ ...e, id: newId(), date: e.date ?? new Date().toISOString() }));
    set((s) => ({ entries: [...made, ...s.entries].sort(newest), settings: active(s.settings) }));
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
  saveBill: (b) => set((s) => ({ bills: b.id ? s.bills.map((x) => (x.id === b.id ? { ...x, ...b, id: x.id } : x)) : [...s.bills, { ...b, id: newId(), paid: [], from: b.from ?? dayKey(new Date()) }] })),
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
    set((s) => ({ goals: [...s.goals, { ...g, id, createdAt: new Date().toISOString() }], settings: active(s.settings) }));
    return id;
  },
  updateGoal: (id, patch) => set((s) => ({ goals: s.goals.map((g) => (g.id === id ? { ...g, ...patch } : g)) })),
  removeGoal: (id) => set((s) => ({ goals: s.goals.filter((g) => g.id !== id) })),
  saveJob: (job) =>
    set(({ settings: s, entries }) => {
      const known = s.jobs.some((j) => j.id === job.id);
      const main = job.main || !s.jobs.some((j) => j.main && j.id !== job.id);
      const list = known ? s.jobs.map((j) => (j.id === job.id ? job : j)) : [...s.jobs, job];
      const jobs = list.map((j) => ({ ...j, main: j.id === job.id ? main : j.main && !main }));
      return { settings: { ...s, jobs, carried: joined(s, jobs, entries) } };
    }),
  editJob: (form) => {
    // Pay that is already due is added under the old details first.
    get().catchUp();
    const s = get();
    const old = s.settings.jobs.find((j) => j.id === form.id);
    if (!old) return;
    const { job, carried, entries } = editJob(s, old, form, new Date());
    set({ entries, settings: { ...s.settings, carried } });
    get().saveJob({ ...job, main: form.main });
    get().catchUp();
  },
  removeJob: (id) =>
    set(({ settings: s, entries }) => {
      const left = s.jobs.filter((j) => j.id !== id);
      const jobs = left.map((j, i) => ({ ...j, main: left.some((x) => x.main) ? j.main : i === 0 }));
      return { settings: { ...s, jobs, carried: joined(s, jobs, entries) } };
    }),
  savePreset: (p) => set(({ settings: s }) => ({ settings: { ...s, presets: s.presets.some((x) => x.id === p.id) ? s.presets.map((x) => (x.id === p.id ? p : x)) : [...s.presets, p] } })),
  removePreset: (id) =>
    set(({ settings: s }) => {
      const { [id]: _, ...budgets } = s.budgets;
      return { settings: { ...s, budgets, presets: s.presets.map((p) => (p.id === id ? { ...p, gone: true } : p)) } };
    }),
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
  if (s.settings.presets !== before.settings.presets || s.settings.incomePresets !== before.settings.incomePresets) setPresets(s.settings.presets, s.settings.incomePresets);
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
  // Every screen redraws when this changes, so it stays quiet within the same minute.
  if (Math.floor(next.getTime() / 60000) === Math.floor(now.getTime() / 60000)) return;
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
export const useBalances = () => {
  const wallets = useStore((s) => s.wallets);
  const entries = useStore((s) => s.entries);
  return useMemo(() => balances(wallets, entries), [wallets, entries]);
};
export const useSummary = () => {
  const data = useData();
  const now = useNow();
  return useMemo(() => summarize(data, now), [data, now]);
};
export const useStreak = () => {
  const settings = useStore((s) => s.settings);
  const now = useNow();
  return useMemo(() => streakOf(settings, now), [settings, now]);
};

const HIDDEN = '₱••••';
/** Amounts for the screens where the eye button can hide them. */
export const useMoney = () => {
  const hidden = useStore((s) => s.settings.hidden);
  return { hidden, money: (n: number, opts?: { sign?: boolean }) => (hidden ? HIDDEN : peso(n, opts)), toggle: () => useStore.getState().set({ hidden: !hidden }) };
};
