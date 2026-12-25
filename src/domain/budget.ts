import { addDays, dayInMonth, dayKey, daysBetween, fromKey, startOfDay } from './dates';
import type { Bill, CategoryId, Data, Entry, Goal, Settings, Wallet } from './types';

export type Period = { key: string; start: Date; end: Date; days: number };
type PayRule = Pick<Settings, 'schedule' | 'payDays' | 'fridayBefore'>;

const beforeWeekend = (d: Date) => (d.getDay() === 6 ? addDays(d, -1) : d.getDay() === 0 ? addDays(d, -2) : d);

/** Every payday that lands near the given day, oldest first. */
export const paydaysAround = (day: Date, s: PayRule) => {
  const found = new Map<string, Date>();
  if (s.schedule === 'weekly') {
    const back = (day.getDay() - (s.payDays[0] ?? 5) + 7) % 7;
    for (let i = -2; i <= 6; i++) {
      const d = addDays(day, -back + i * 7);
      found.set(dayKey(d), d);
    }
  } else {
    const days = s.payDays.length ? s.payDays : [30];
    for (let m = -2; m <= 3; m++)
      for (const n of days) {
        const d = dayInMonth(day.getFullYear(), day.getMonth() + m, n);
        const paid = s.fridayBefore ? beforeWeekend(d) : d;
        found.set(dayKey(paid), paid);
      }
  }
  return [...found.values()].sort((a, b) => a.getTime() - b.getTime());
};

/** The stretch from one payday up to the day before the next one. */
export const periodFor = (now: Date, s: PayRule): Period => {
  const today = startOfDay(now);
  const all = paydaysAround(today, s);
  const next = all.findIndex((d) => d > today);
  const start = all[next - 1];
  const end = addDays(all[next], -1);
  return { key: dayKey(start), start, end, days: daysBetween(start, end) + 1 };
};
export const previousPeriod = (p: Period, s: PayRule) => periodFor(addDays(p.start, -1), s);
export const nextPayday = (p: Period) => addDays(p.end, 1);

export const inPeriod = (iso: string, p: Period) => {
  const d = startOfDay(new Date(iso));
  return d >= p.start && d <= p.end;
};
/** Everyday spending. Bills are set aside on their own, so they are not counted twice. */
export const isEveryday = (e: Entry) => e.kind === 'expense' && !e.billId;

export const billDate = (b: Bill, p: Period) => {
  for (const m of [0, 1]) {
    const d = dayInMonth(p.start.getFullYear(), p.start.getMonth() + m, b.dueDay);
    if (d >= p.start && d <= p.end) return b.from && dayKey(d) < b.from ? null : d;
  }
  return null;
};
export const billsIn = (bills: Bill[], p: Period) =>
  bills
    .flatMap((bill) => {
      const date = billDate(bill, p);
      return date ? [{ bill, date, paid: bill.paid.includes(dayKey(date)) }] : [];
    })
    .sort((a, b) => a.date.getTime() - b.date.getTime());
/** The next unpaid due date of a bill, today or later. */
export const nextDue = (b: Bill, now: Date) => {
  const today = startOfDay(now);
  for (let m = 0; m < 14; m++) {
    const d = dayInMonth(today.getFullYear(), today.getMonth() + m, b.dueDay);
    if (d >= today && !b.paid.includes(dayKey(d))) return d;
  }
  return today;
};

export const saved = (g: Goal, entries: Entry[]) => entries.reduce((n, e) => (e.goalId === g.id ? n + e.amount : n), 0);
export const paydaysLeft = (g: Goal, have: number) => (g.each > 0 ? Math.max(0, Math.ceil((g.target - have) / g.each)) : 0);
export const goalDates = (g: Goal, have: number, now: Date, s: PayRule) => {
  const dates: Date[] = [];
  let p = periodFor(now, s);
  for (let i = 0; i < Math.min(paydaysLeft(g, have), 240); i++) {
    const d = nextPayday(p);
    dates.push(d);
    p = periodFor(d, s);
  }
  return dates;
};

export type Summary = ReturnType<typeof summarize>;
export const summarize = (data: Data, now: Date, p = periodFor(now, data.settings)) => {
  const { settings, entries, bills, goals } = data;
  const mine = entries.filter((e) => inPeriod(e.date, p));
  const extra = mine.reduce((n, e) => (e.kind === 'income' && e.category !== 'salary' ? n + e.amount : n), 0);
  const income = settings.takeHome + extra + (settings.carried[p.key] ?? 0);
  const billsTotal = billsIn(bills, p).reduce((n, b) => n + b.bill.amount, 0);
  const deposited = mine.reduce((n, e) => (e.goalId ? n + e.amount : n), 0);
  const planned = goals.reduce((n, g) => n + Math.min(g.each, Math.max(0, g.target - saved(g, entries))), 0);
  const goalsTotal = Math.max(deposited, settings.paydaysDone.includes(p.key) ? 0 : planned);
  const everyday = mine.filter(isEveryday);
  const spent = everyday.reduce((n, e) => n + e.amount, 0);
  const left = income - billsTotal - goalsTotal - spent;
  const daysLeft = Math.min(p.days, Math.max(1, daysBetween(startOfDay(now), p.end) + 1));
  const byDay = Array.from({ length: p.days }, (_, i) => {
    const date = addDays(p.start, i);
    const key = dayKey(date);
    const list = everyday.filter((e) => dayKey(new Date(e.date)) === key);
    return { date, key, entries: list, spent: list.reduce((n, e) => n + e.amount, 0) };
  });
  const byCategory: Partial<Record<CategoryId, number>> = {};
  for (const e of everyday) byCategory[e.category] = (byCategory[e.category] ?? 0) + e.amount;
  return { period: p, income, bills: billsTotal, goals: goalsTotal, spent, left, daysLeft, perDay: Math.floor(Math.max(0, left) / daysLeft), byDay, byCategory };
};

export const balance = (w: Wallet, entries: Entry[]) =>
  entries.reduce((n, e) => {
    if (e.walletId === w.id) n += e.kind === 'income' ? e.amount : -e.amount;
    if (e.toWalletId === w.id) n += e.amount;
    return n;
  }, w.opening);
export const totals = (wallets: Wallet[], entries: Entry[]) => {
  let owned = 0;
  let owed = 0;
  for (const w of wallets) {
    const b = balance(w, entries);
    if (b < 0) owed -= b;
    else owned += b;
  }
  return { owned, owed, net: owned - owed };
};

/** Money in the bank, e-bank and cash wallets for the coming days, from what is already planned. */
export const forecast = (data: Data, now: Date, days = 30) => {
  const today = startOfDay(now);
  const last = addDays(today, days);
  let money = data.wallets.filter((w) => !w.credit).reduce((n, w) => n + balance(w, data.entries), 0);
  const events: { date: Date; title: string; icon: string; amount: number }[] = [];
  for (const b of data.bills)
    for (let m = 0; m < 3; m++) {
      const d = dayInMonth(today.getFullYear(), today.getMonth() + m, b.dueDay);
      if (d >= today && d <= last && !b.paid.includes(dayKey(d))) events.push({ date: d, title: b.name, icon: b.icon, amount: -b.amount });
    }
  const left = new Map(data.goals.map((g) => [g.id, Math.max(0, g.target - saved(g, data.entries))]));
  for (let p = periodFor(today, data.settings); nextPayday(p) <= last; p = periodFor(nextPayday(p), data.settings)) {
    const date = nextPayday(p);
    if (data.settings.takeHome) events.push({ date, title: 'Salary', icon: 'briefcase', amount: data.settings.takeHome });
    let put = 0;
    for (const g of data.goals) {
      const n = Math.min(g.each, left.get(g.id) ?? 0);
      left.set(g.id, (left.get(g.id) ?? 0) - n);
      put += n;
    }
    if (put) events.push({ date, title: 'To goals', icon: 'target', amount: -put });
  }
  events.sort((a, b) => a.date.getTime() - b.date.getTime() || b.amount - a.amount);
  const points = Array.from({ length: days + 1 }, (_, i) => {
    const date = addDays(today, i);
    for (const e of events) if (dayKey(e.date) === dayKey(date)) money += e.amount;
    return { date, money };
  });
  const lowest = points.reduce((a, b) => (b.money < a.money ? b : a));
  return { points, events, lowest };
};

/** Adds pay and goal deposits for paydays that arrived since the last visit. */
export const paydayEntries = (data: Data, now: Date, id: () => string) => {
  const { settings } = data;
  const entries: Entry[] = [];
  const done: string[] = [];
  if (!settings.startedAt) return { entries, done };
  const began = startOfDay(new Date(settings.startedAt));
  const list: Period[] = [];
  for (let p = periodFor(now, settings); p.start > began && list.length < 60; p = previousPeriod(p, settings)) list.unshift(p);
  for (const p of list) {
    if (settings.paydaysDone.includes(p.key)) continue;
    const date = new Date(fromKey(p.key).setHours(8)).toISOString();
    if (settings.payWalletId && settings.takeHome)
      entries.push({ id: id(), kind: 'income', title: 'Salary', amount: settings.takeHome, category: 'salary', walletId: settings.payWalletId, date });
    for (const g of data.goals) {
      if (startOfDay(new Date(g.createdAt)) > p.start) continue;
      const amount = Math.min(g.each, g.target - saved(g, [...data.entries, ...entries]));
      if (amount > 0) entries.push({ id: id(), kind: 'goal', title: g.name, amount, category: 'savings', walletId: g.walletId, goalId: g.id, date });
    }
    done.push(p.key);
  }
  return { entries, done };
};
