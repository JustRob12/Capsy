import { periodFor } from './budget';
import { addDays, dayKey } from './dates';
import type { Bill, CategoryId, Data, Entry, Settings, Wallet } from './types';

export const defaultSettings: Settings = {
  onboarded: false,
  name: '',
  capsule: 'Kin',
  schedule: 'twice',
  payDays: [15, 30],
  fridayBefore: true,
  takeHome: 0,
  look: 'light',
  theme: 'Orange',
  budgets: {},
  carried: {},
  paydaysDone: [],
  lock: false,
  hideBalances: false,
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
    takeHome: 28500,
    payWalletId: 'w-bpi',
    fridayBefore: false,
    budgets: { food: 4500, groceries: 3000, fun: 1990, transport: 1800 },
  };
  const p = periodFor(now, settings);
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
    e('Salary', 28500, 'salary', 'w-bpi', at(0, 8), { kind: 'income' }),
    e('Siargao trip', 2500, 'savings', 'w-bpi', at(0, 8), { kind: 'goal', goalId: 'g-siargao' }),
    e('New laptop', 2500, 'savings', 'w-bpi', at(0, 8), { kind: 'goal', goalId: 'g-laptop' }),
  ];
  settings.paydaysDone.push(p.key);

  const past = [12300, 10500, 8800, 11900, 9900];
  const pastCats: [CategoryId, string, number][] = [['food', 'Food and coffee', 0.42], ['groceries', 'Groceries', 0.28], ['fun', 'Weekend', 0.17], ['transport', 'Fares', 0.13]];
  let q = p;
  past.forEach((total) => {
    q = periodFor(addDays(q.start, -1), settings);
    settings.paydaysDone.push(q.key);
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
  const goalStart = (id: string, name: string, before: number) => {
    let g = p;
    for (let i = 0; i < before; i++) {
      g = periodFor(addDays(g.start, -1), settings);
      const d = new Date(g.start);
      d.setHours(8);
      entries.push(e(name, 2500, 'savings', 'w-bpi', d.toISOString(), { kind: 'goal', goalId: id }));
    }
    return g.start.toISOString();
  };
  const siargao = goalStart('g-siargao', 'Siargao trip', 9);
  const laptop = goalStart('g-laptop', 'New laptop', 6);

  const created = addDays(p.start, -160).getTime();
  let order = 0;
  const wallet = (id: string, provider: string, name: string, type: Wallet['type'], color: string, target: number, more: Partial<Wallet> = {}): Wallet => {
    const moved = entries.reduce((sum, x) => (x.walletId === id ? sum + (x.kind === 'income' ? x.amount : -x.amount) : sum), 0);
    return { id, provider, name, type, color, opening: target - moved, createdAt: new Date(created + order++).toISOString(), ...more };
  };
  const wallets = [
    wallet('w-mari', 'MariBank', 'Emergency savings', 'E-bank', '#EA5F00', 52000, { last4: '7750' }),
    wallet('w-bpi', 'BPI', 'Payroll savings', 'Bank', '#A3161F', 31450, { last4: '4821' }),
    wallet('w-gcash', 'GCash', 'Everyday wallet', 'E-bank', '#0A5FD6', 4860, { last4: '3306' }),
    wallet('w-cash', 'Cash', 'Cash', 'Personal', '#5F6162', 1930),
    wallet('w-bdo', 'BDO', 'Credit card', 'Bank', '#12398A', -6120, { last4: '9014', credit: true, dueDay: 6 }),
  ];
  const day = (offset: number) => addDays(p.start, Math.min(p.days - 1, offset)).getDate();
  const bill = (id: string, name: string, icon: string, amount: number, dueDay: number, paid: string[] = []): Bill => ({ id, name, icon, amount, dueDay, walletId: 'w-bpi', paid });
  const nextWeek = addDays(p.end, 7).getDate();
  const bills = [
    bill('b-rent', 'Rent', 'home', 7500, day(1), [dayKey(addDays(p.start, 1))]),
    bill('b-electric', 'Electric bill', 'bolt', 2180, day(9)),
    bill('b-internet', 'Home internet', 'wifi', 1599, day(12)),
    bill('b-water', 'Water', 'drop', 931, day(13)),
    bill('b-phone', 'Phone plan', 'phone', 899, nextWeek),
  ];
  return {
    wallets,
    entries,
    bills,
    goals: [
      { id: 'g-siargao', name: 'Siargao trip', icon: 'plane', target: 40000, each: 2500, walletId: 'w-bpi', createdAt: siargao },
      { id: 'g-laptop', name: 'New laptop', icon: 'laptop', target: 55000, each: 2500, walletId: 'w-bpi', createdAt: laptop },
    ],
    settings,
  };
};
