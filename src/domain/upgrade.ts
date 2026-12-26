import { jobKey } from './budget';
import { defaultSettings } from './sample';
import type { Data, Entry, Goal, Job, PaySchedule, Settings } from './types';

/** What the first version of Capsy saved: one payday setup, and goals that took deposits. */
type OldSettings = { schedule?: PaySchedule; payDays?: number[]; fridayBefore?: boolean; takeHome?: number; payWalletId?: string };
type Raw = { wallets: Data['wallets']; entries: (Omit<Entry, 'kind'> & { kind: string })[]; bills: Data['bills']; goals: Goal[]; settings: Partial<Settings> & OldSettings };

const FIRST = 'job-1';
const withJob = (all: Record<string, number>) => Object.fromEntries(Object.entries(all).map(([k, n]) => [k.includes(':') ? k : jobKey({ id: FIRST }, k), n]));

/** Brings data from an older version up to date. Data that is already up to date passes through unchanged. */
export const upgrade = (raw: Raw): Data => {
  const { schedule, payDays, fridayBefore, takeHome, payWalletId, ...s } = raw.settings;
  const old: Job[] = schedule && payDays && takeHome ? [{ id: FIRST, name: 'My job', schedule, payDays, fridayBefore: !!fridayBefore, takeHome, walletId: payWalletId, main: true, since: s.startedAt ?? new Date().toISOString() }] : [];
  return {
    // The bank used to stand above the name the person typed. Now the bank is the name, and what they typed is the subtitle.
    wallets: raw.wallets.map((w) => (w.sub !== undefined ? w : w.name === w.provider ? { ...w, sub: '' } : { ...w, name: w.provider, sub: w.name })),
    bills: raw.bills,
    goals: raw.goals,
    // Deposits took money out of the wallet in Capsy, but it never left the real one. Without them the balance is right again.
    entries: raw.entries.filter((e) => e.kind !== 'goal').map((e) => (e.category === 'salary' && !e.jobId ? { ...e, jobId: FIRST } : e)) as Entry[],
    settings: {
      ...defaultSettings,
      ...s,
      jobs: s.jobs ?? old,
      carried: withJob(s.carried ?? {}),
      paydaysDone: (s.paydaysDone ?? []).map((k) => (k.includes(':') ? k : jobKey({ id: FIRST }, k))),
      reminders: { ...defaultSettings.reminders, ...s.reminders },
      trips: { ...defaultSettings.trips, ...s.trips },
    },
  };
};
