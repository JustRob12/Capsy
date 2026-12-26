import { subIcon } from './services';
import { jobKey, periodFor } from './budget';
import { addDays, dayKey } from './dates';
import { markDay } from './streak';
import { ALL_WALLETS, type Bill, type CategoryId, type Data, type Entry, type Job, type Settings, type Wallet } from './types';

export const defaultSettings: Settings = {
  onboarded: false,
  name: '',
  capsule: 'Kin',
  jobs: [],
  look: 'light',
  theme: 'Orange',
  budgets: {},
  presets: [],
  incomePresets: [],
  carried: {},
  paydaysDone: [],
  lock: false,
  hideBalances: false,
  hidden: false,
  homeView: 'spend',
  walletView: 'grid',
  active: [],
  reminders: { bills: true, daily: true, log: false, recap: true },
  trips: { on: false, km: 5, muted: [], usual: {} },
};
export const emptyData = (): Data => ({ wallets: [], entries: [], bills: [], goals: [], settings: { ...defaultSettings } });

/** The same story as the Figma screens, moved to the pay period around the given day. */
export const sampleData = (now: Date): Data => {
  const settings: Settings = {
    ...defaultSettings,
    onboarded: true,
    name: 'Mika',
    budgets: { food: 4500, groceries: 3000, fun: 1990, transport: 1800 },
  };
  const since = now.toISOString();
  const job: Job = { id: 'j-studio', name: 'Brightleaf Studio', start: '2024-06-03', schedule: 'twice', payDays: [15, 30], fridayBefore: false, takeHome: 28500, walletId: 'w-bpi', main: true, since };
  settings.jobs = [job, { id: 'j-cafe', name: 'Night Owl Café', start: '2026-03-07', schedule: 'monthly', payDays: [26], fridayBefore: false, takeHome: 4500, walletId: 'w-gcash', since }];
  for (let i = 11; i >= 0; i--) Object.assign(settings, markDay(settings, addDays(now, -i)));
  const p = periodFor(now, job);
  settings.startedAt = addDays(p.start, -90).toISOString();
  const at = (offset: number, h = 12, m = 0) => {
    const d = addDays(p.start, offset);
    d.setHours(h, m);
    return d.toISOString();
  };
  let n = 0;
  const e = (title: string, amount: number, category: CategoryId, walletId: string, date: string, more: Partial<Entry> = {}): Entry => ({ id: `s${n++}`, kind: 'expense', title, amount, category, walletId, date, ...more });
  const today = Math.min(p.days - 1, Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() - p.start.getTime()) / 86400000));
  const late = (offset: number) => Math.min(offset, today);

  const entries: Entry[] = [
    e('Lunch', 185, 'food', 'w-cash', at(late(7), 9, 20)),
    e('Jeepney fare', 64, 'transport', 'w-cash', at(late(7), 8, 5)),
    e('Ride home', 185, 'transport', 'w-gcash', at(late(6), 21, 40)),
    e('Coffee with Ana', 165, 'food', 'w-gcash', at(late(6), 15, 15)),
    e('Movie night', 610, 'fun', 'w-gcash', at(late(5), 19, 30)),
    e('Dinner', 480, 'food', 'w-gcash', at(late(4), 19, 10)),
    e('Bus and train', 230, 'transport', 'w-gcash', at(late(4), 8, 30)),
    e('Weekly groceries', 1311, 'groceries', 'w-bpi', at(late(3), 19, 12)),
    e('Milk tea', 120, 'food', 'w-gcash', at(late(2), 16)),
    e('Family lunch', 890, 'food', 'w-gcash', at(late(1), 12, 40)),
    e('Lunch', 300, 'food', 'w-gcash', at(late(0), 12, 15)),
    e('Bus', 211, 'transport', 'w-gcash', at(late(0), 8, 10)),
    e('Songs', 299, 'fun', 'w-gcash', at(late(0), 20)),
    e('Rent', 7500, 'bills', 'w-bpi', at(late(1), 9), { billId: 'b-rent' }),
    e(job.name, job.takeHome, 'salary', 'w-bpi', at(0, 8), { kind: 'income', jobId: job.id }),
  ];
  settings.paydaysDone.push(jobKey(job, p.key));

  const past = [12300, 10500, 8800, 11900, 9900];
  const pastCats: [CategoryId, string, number][] = [['food', 'Food and coffee', 0.42], ['groceries', 'Groceries', 0.28], ['fun', 'Weekend', 0.17], ['transport', 'Fares', 0.13]];
  let q = p;
  past.forEach((total) => {
    q = periodFor(addDays(q.start, -1), job);
    settings.paydaysDone.push(jobKey(job, q.key));
    let rest = total;
    pastCats.forEach(([cat, title, share], i) => {
      const amount = i === pastCats.length - 1 ? rest : Math.round(total * share);
      rest -= amount;
      for (let k = 0; k < 3; k++) {
        const d = addDays(q.start, Math.min(q.days - 1, i + k * 4 + (k * i) % 3));
        d.setHours(12 + i);
        entries.push(e(title, k < 2 ? Math.round(amount / 3) : amount - 2 * Math.round(amount / 3), cat, 'w-gcash', d.toISOString()));
      }
    });
  });
  const created = addDays(p.start, -160).getTime();
  let order = 0;
  const wallet = (id: string, provider: string, sub: string, type: Wallet['type'], color: string, target: number, more: Partial<Wallet> = {}): Wallet => {
    const moved = entries.reduce((sum, x) => (x.walletId === id ? sum + (x.kind === 'income' ? x.amount : -x.amount) : sum), 0);
    return { id, provider, name: provider, sub, type, color, opening: target - moved, createdAt: new Date(created + order++).toISOString(), ...more };
  };
  const wallets = [
    wallet('w-mari', 'MariBank', 'Emergency', 'E-bank', '#EA5F00', 52000, { last4: '7750' }),
    wallet('w-bpi', 'BPI', 'Payroll', 'Bank', '#A3161F', 31450, { last4: '4821' }),
    wallet('w-gcash', 'GCash', 'Shopping', 'E-bank', '#0A5FD6', 4860, { last4: '3306' }),
    wallet('w-cash', 'Cash', 'Pocket money', 'Personal', '#5F6162', 1930),
    wallet('w-bdo', 'BDO', 'Credit card', 'Bank', '#12398A', -6120, { last4: '9014', credit: true, dueDay: 6 }),
  ];
  const day = (offset: number) => addDays(p.start, Math.min(p.days - 1, offset)).getDate();
  const bill = (id: string, name: string, icon: string, amount: number, dueDay: number, paid: string[] = []): Bill => ({ id, name, icon, amount, dueDay, walletId: 'w-bpi', paid });
  const plan = (id: string, service: string, amount: number, next: Date, yearly = false): Bill => ({ ...bill(id, service, subIcon(service), amount, next.getDate()), sub: true, service, from: dayKey(next), ...(yearly && { month: next.getMonth() }) });
  const part = (id: string, name: string, icon: string, amount: number, next: Date, count: number, before: number, to: string): Bill => ({ ...bill(id, name, icon, amount, next.getDate()), from: dayKey(next), parts: { count, before, to } });
  const nextWeek = addDays(p.end, 7).getDate();
  const bills = [
    bill('b-rent', 'Rent', 'home', 7500, day(1), [dayKey(addDays(p.start, 1))]),
    bill('b-electric', 'Electric bill', 'bolt', 2180, day(9)),
    bill('b-internet', 'Home internet', 'wifi', 1599, day(12)),
    bill('b-water', 'Water', 'drop', 931, day(13)),
    bill('b-phone', 'Phone plan', 'phone', 899, nextWeek),
    plan('b-netflix', 'Netflix', 549, addDays(p.end, 4)),
    plan('b-spotify', 'Spotify', 169, addDays(p.end, 6)),
    plan('b-chatgpt', 'ChatGPT', 1100, addDays(p.end, 9)),
    plan('b-canva', 'Canva', 2490, addDays(p.end, 40), true),
    part('b-moto', 'Motorcycle', 'car', 2900, addDays(p.end, 5), 36, 14, 'Dealer loan'),
    part('b-cell', 'Phone', 'phone', 1850, addDays(p.end, 7), 12, 5, 'Home Credit'),
    part('b-laptop', 'Laptop', 'laptop', 3250, addDays(p.end, 12), 6, 2, 'SPayLater'),
  ];
  return {
    wallets,
    entries,
    bills,
    goals: [
      { id: 'g-siargao', name: 'Siargao trip', icon: 'plane', target: 40000, walletId: 'w-bpi', createdAt: settings.startedAt! },
      { id: 'g-laptop', name: 'New laptop', icon: 'laptop', target: 55000, walletId: 'w-mari', createdAt: settings.startedAt! },
      { id: 'g-house', name: 'House fund', icon: 'home', target: 200000, walletId: ALL_WALLETS, createdAt: settings.startedAt! },
    ],
    settings,
  };
};
