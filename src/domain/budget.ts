import { addDays, dayInMonth, dayKey, daysBetween, fromKey, startOfDay } from './dates';
import { ALL_WALLETS, type Bill, type CategoryId, type Data, type Entry, type Goal, type Job, type PayRule, type Settings, type Wallet } from './types';

export type Period = { key: string; start: Date; end: Date; days: number };

const beforeWeekend = (d: Date) => (d.getDay() === 6 ? addDays(d, -1) : d.getDay() === 0 ? addDays(d, -2) : d);

/** Paydays near the given day with the day number that made them, oldest first. */
const paydays = (day: Date, r: PayRule) => {
  const found = new Map<string, { date: Date; n: number }>();
  const add = (d: Date, n: number) => {
    const move = r.moved?.find((m) => m.from === dayKey(d));
    const date = move ? fromKey(move.to) : d;
    const key = dayKey(date);
    if (r.kept && key > r.kept.start && key <= r.kept.until) return;
    found.set(key, { date, n });
  };
  if (r.schedule === 'weekly') {
    const n = r.payDays[0] ?? 5;
    const back = (day.getDay() - n + 7) % 7;
    for (let i = -2; i <= 6; i++) add(addDays(day, -back + i * 7), n);
  } else
    for (let m = -2; m <= 3; m++)
      for (const n of r.payDays.length ? r.payDays : [30]) {
        const d = dayInMonth(day.getFullYear(), day.getMonth() + m, n);
        add(r.fridayBefore ? beforeWeekend(d) : d, n);
      }
  if (r.kept && !found.has(r.kept.start)) found.set(r.kept.start, { date: fromKey(r.kept.start), n: 0 });
  return [...found.values()].sort((a, b) => a.date.getTime() - b.date.getTime());
};
export const paydaysAround = (day: Date, r: PayRule) => paydays(day, r).map((p) => p.date);

/** Without a job there is no payday, so everything runs by calendar month. */
const NO_JOB: Job = { id: '', name: '', schedule: 'monthly', payDays: [1], fridayBefore: false, takeHome: 0, since: '' };
/** The job whose payday resets spending. */
export const mainJob = (s: Pick<Settings, 'jobs'>) => s.jobs.find((j) => j.main) ?? s.jobs[0] ?? NO_JOB;
/** What to call the days between resets. */
export const periodWord = (s: Pick<Settings, 'jobs'>) => (s.jobs.length ? 'cutoff' : 'month');
export const jobKey = (job: Pick<Job, 'id'>, day: string) => `${job.id}:${day}`;
export const nextPay = (job: Job, now: Date) => {
  const today = startOfDay(now);
  const from = job.start && fromKey(job.start) > today ? fromKey(job.start) : addDays(today, 1);
  return paydaysAround(from, job).find((d) => d >= from)!;
};
/** The next payday of every job, soonest first. */
export const nextPays = (s: Pick<Settings, 'jobs'>, now: Date) => s.jobs.map((job) => ({ job, date: nextPay(job, now) })).sort((a, b) => a.date.getTime() - b.date.getTime());

/** The days the next payday can move to: after the last one, and before the one that follows. */
export const moveRange = (job: Job, now: Date, every: boolean) => {
  const today = startOfDay(now);
  const next = nextPay(job, now);
  const after = paydaysAround(next, job).find((d) => d > next)!;
  const paidToday = paydaysAround(today, job).some((d) => dayKey(d) === dayKey(today));
  return { from: every || paidToday ? addDays(today, 1) : today, to: addDays(after, -1) };
};
/** A new schedule starts from the next payday, so the cutoff that is running stays as it is. */
export const reschedule = (job: Job, rule: Pick<PayRule, 'schedule' | 'payDays' | 'fridayBefore'>, now: Date): Job => {
  if (rule.schedule === job.schedule && rule.fridayBefore === job.fridayBefore && rule.payDays.join() === job.payDays.join()) return job;
  return { ...job, ...rule, moved: [], kept: { start: periodFor(now, job).key, until: dayKey(now) }, since: now.toISOString() };
};
/** Still in the cutoff the job was added in, with no pay from it yet. Until then a change is a correction, not a new schedule. */
export const isNewJob = (job: Job, entries: Entry[], now: Date) => periodFor(now, job).start <= startOfDay(new Date(job.since)) && !entries.some((e) => e.jobId === job.id);
/** Saves changed details of a job. A new job is worked out again as if it had been typed right the first time. */
export const editJob = (data: Pick<Data, 'settings' | 'entries'>, old: Job, form: Job, now: Date): { job: Job; carried: Settings['carried']; entries: Entry[] } => {
  const { settings, entries } = data;
  // The name on past pay follows, unless the person changed that entry by hand.
  const renamed = old.name === form.name ? entries : entries.map((e) => (e.jobId === old.id && e.title === old.name ? { ...e, title: form.name } : e));
  if (!isNewJob(old, entries, now)) return { job: { ...reschedule(old, form, now), name: form.name, start: form.start, takeHome: form.takeHome, walletId: form.walletId }, carried: settings.carried, entries: renamed };
  const joined = new Date(old.since);
  const rule = form.schedule === old.schedule && form.fridayBefore === old.fridayBefore && form.payDays.join() === old.payDays.join() ? old : { moved: [], kept: undefined };
  const job: Job = { ...form, id: old.id, since: old.since, moved: rule.moved, kept: rule.kept };
  const { [partOfPay(old, joined).key]: was, ...carried } = settings.carried;
  const part = partOfPay(job, joined);
  return { job, carried: was === undefined ? settings.carried : { ...carried, [part.key]: part.amount }, entries: renamed };
};
/** Moves the next payday to another day, once or for every payday. Null when that day is already a payday. */
export const movePayday = (job: Job, date: Date, every: boolean, now: Date): Job | null => {
  const next = paydays(now, job).find((p) => dayKey(p.date) === dayKey(nextPay(job, now)))!;
  const key = dayKey(next.date);
  const to = dayKey(date);
  if (every) {
    const day = job.schedule === 'weekly' ? date.getDay() : date.getDate();
    if (job.schedule === 'twice' && job.payDays.some((n) => n !== next.n && n === day)) return null;
    return reschedule(job, { ...job, payDays: job.schedule === 'twice' ? job.payDays.map((n) => (n === next.n ? day : n)).sort((a, b) => a - b) : [day] }, now);
  }
  const from = job.moved?.find((m) => m.to === key)?.from ?? key;
  const rest = (job.moved ?? []).filter((m) => m.from !== from).slice(-24);
  return { ...job, moved: from === to ? rest : [...rest, { from, to }] };
};
/** When a cutoff is joined partway, only the rest of its pay is planned. */
export const partOfPay = (job: Job, now: Date) => {
  const p = periodFor(now, job);
  return { key: jobKey(job, p.key), amount: Math.round((job.takeHome * (daysBetween(now, p.end) + 1)) / p.days) - job.takeHome };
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

export const inPeriod = (iso: string, p: Pick<Period, 'start' | 'end'>) => {
  const d = startOfDay(new Date(iso));
  return d >= p.start && d <= p.end;
};
/** Everyday spending. Bills are set aside on their own, so they are not counted twice. */
export const isEveryday = (e: Entry) => e.kind === 'expense' && !e.billId;

/** Payments of an installment made so far, with the ones from before it was added. */
export const partsPaid = (b: Bill) => (b.parts ? Math.min(b.parts.count, b.parts.before + b.paid.length) : 0);
export const partsLeft = (b: Bill) => (b.parts ? b.parts.count - partsPaid(b) : 0);
/** The day of the last payment. Payments logged before the first date here no longer have a place after it. */
export const lastPart = (b: Bill) => {
  const from = fromKey(b.from!);
  const ahead = b.parts!.count - b.parts!.before - b.paid.filter((k) => k < b.from!).length;
  return dayInMonth(from.getFullYear(), from.getMonth() + ahead - 1, b.dueDay);
};
/** The due dates of a bill in the months that follow a day, from the first of that month. */
const dueDates = (b: Bill, from: Date, months: number) => {
  const last = b.parts && lastPart(b);
  return Array.from({ length: months }, (_, m) => dayInMonth(from.getFullYear(), from.getMonth() + m, b.dueDay)).filter((d) => (b.month === undefined || d.getMonth() === b.month) && !(b.from && dayKey(d) < b.from) && !(last && d > last));
};
/** The payments of an installment that are still open, oldest first. */
export const openParts = (b: Bill) => (b.parts ? dueDates(b, fromKey(b.from!), b.parts.count).filter((d) => !b.paid.includes(dayKey(d))) : []);
export const billDate = (b: Bill, p: Period) => dueDates(b, p.start, 2).find((d) => d >= p.start && d <= p.end) ?? null;
/** What a bill costs in a usual month. */
export const perMonth = (b: Bill) => (b.parts && !partsLeft(b) ? 0 : b.month === undefined ? b.amount : b.amount / 12);
export const billsIn = (bills: Bill[], p: Period) =>
  bills
    .flatMap((bill) => {
      const date = billDate(bill, p);
      return date ? [{ bill, date, paid: bill.paid.includes(dayKey(date)) }] : [];
    })
    .sort((a, b) => a.date.getTime() - b.date.getTime());
/** The next unpaid due dates of a bill, today or later. */
export const nextDues = (b: Bill, now: Date, count: number) => {
  const today = startOfDay(now);
  return dueDates(b, today, 37).filter((d) => d >= today && !b.paid.includes(dayKey(d))).slice(0, count);
};
export const nextDue = (b: Bill, now: Date) => nextDues(b, now, 1)[0] ?? startOfDay(now);

/** Every bill with its next unpaid date, soonest first. A late one from this cutoff keeps its own date, and a paid off installment is left out. */
export const upcoming = (bills: Bill[], p: Period, now: Date) =>
  bills
    .filter((bill) => !bill.parts || partsLeft(bill) > 0)
    .map((bill) => ({ bill, date: openParts(bill)[0] ?? billsIn([bill], p).find((b) => !b.paid)?.date ?? nextDue(bill, now) }))
    .sort((a, b) => a.date.getTime() - b.date.getTime());

/** How many days before its due date a bill sends a reminder. */
export const REMIND_DAYS = 3;
/** Bills to point out in the app: unpaid ones due within the reminder days, and late ones from this cutoff. */
export const dueSoon = (bills: Bill[], p: Period, now: Date) => {
  const today = startOfDay(now);
  return [
    ...billsIn(bills, p).filter((b) => !b.paid && b.date < today),
    // A missed payment of an installment stays open until it is paid.
    ...bills.flatMap((bill) => openParts(bill).filter((d) => d < p.start).map((date) => ({ bill, date }))),
    ...bills.flatMap((bill) => nextDues(bill, now, 1).map((date) => ({ bill, date }))).filter((b) => daysBetween(today, b.date) <= REMIND_DAYS),
  ].map(({ bill, date }) => ({ bill, date })).sort((a, b) => a.date.getTime() - b.date.getTime());
};

/** What was spent and what came in on each day, from the given day on. */
export const daysOf = (entries: Entry[], start: Date, count: number) => {
  const mine = entries.filter((e) => inPeriod(e.date, { start, end: addDays(start, count - 1) }));
  return Array.from({ length: count }, (_, i) => {
    const date = addDays(start, i);
    const key = dayKey(date);
    const today = mine.filter((e) => dayKey(new Date(e.date)) === key);
    const list = today.filter(isEveryday);
    const income = today.filter((e) => e.kind === 'income');
    return { date, key, entries: list, spent: list.reduce((n, e) => n + e.amount, 0), income, came: income.reduce((n, e) => n + e.amount, 0) };
  });
};

export type Summary = ReturnType<typeof summarize>;
export const summarize = (data: Data, now: Date, p = periodFor(now, mainJob(data.settings))) => {
  const { settings, entries, bills } = data;
  const job = mainJob(settings);
  const mine = entries.filter((e) => inPeriod(e.date, p));
  const pay = job.takeHome;
  // Pay from other jobs counts on the day it arrives.
  const extra = mine.reduce((n, e) => (e.kind === 'income' && !(e.category === 'salary' && e.jobId === job.id) ? n + e.amount : n), 0);
  const carried = settings.carried[jobKey(job, p.key)] ?? 0;
  const income = pay + extra + carried;
  const billsTotal = billsIn(bills, p).reduce((n, b) => n + b.bill.amount, 0);
  const everyday = mine.filter(isEveryday);
  const spent = everyday.reduce((n, e) => n + e.amount, 0);
  const left = income - billsTotal - spent;
  const daysLeft = Math.min(p.days, Math.max(1, daysBetween(startOfDay(now), p.end) + 1));
  const byDay = daysOf(mine, p.start, p.days);
  const byCategory: Partial<Record<CategoryId, number>> = {};
  for (const e of everyday) byCategory[e.category] = (byCategory[e.category] ?? 0) + e.amount;
  return { hasJob: !!job.id, period: p, pay, extra, carried, income, bills: billsTotal, spent, left, daysLeft, perDay: Math.floor(Math.max(0, left) / daysLeft), byDay, byCategory };
};

export const balance = (w: Wallet, entries: Entry[]) =>
  entries.reduce((n, e) => {
    if (e.walletId === w.id) n += e.kind === 'income' ? e.amount : -e.amount;
    if (e.toWalletId === w.id) n += e.amount;
    return n;
  }, w.opening);
/** The balance of every wallet, read in one pass so a long history stays quick. */
export const balances = (wallets: Wallet[], entries: Entry[]) => {
  const all = new Map(wallets.map((w) => [w.id, w.opening]));
  const add = (id: string | undefined, n: number) => { const was = id && all.get(id); if (typeof was === 'number') all.set(id!, was + n); };
  for (const e of entries) {
    add(e.walletId, e.kind === 'income' ? e.amount : -e.amount);
    add(e.toWalletId, e.amount);
  }
  return all;
};
export const totals = (wallets: Wallet[], entries: Entry[]) => {
  let owned = 0;
  let owed = 0;
  for (const b of balances(wallets, entries).values()) {
    if (b < 0) owed -= b;
    else owned += b;
  }
  return { owned, owed, net: owned - owed };
};

/** The line under the total: what is owed on credit cards, or how many wallets it covers. */
export const totalNote = ({ owned, owed }: ReturnType<typeof totals>, count: number, money: (n: number) => string) =>
  owed ? `${money(owned)} minus ${money(owed)} owed` : `In ${count} ${count === 1 ? 'wallet' : 'wallets'}`;

export const goalBalance = (g: Pick<Goal, 'walletId'>, wallets: Wallet[], entries: Entry[]) => {
  if (g.walletId === ALL_WALLETS) return totals(wallets, entries).net;
  const w = wallets.find((x) => x.id === g.walletId);
  return w ? balance(w, entries) : 0;
};

/** Money in the bank, e-bank and cash wallets for the coming days, from what is already planned. */
export const forecast = (data: Data, now: Date, days = 30) => {
  const today = startOfDay(now);
  const last = addDays(today, days);
  let money = data.wallets.filter((w) => !w.credit).reduce((n, w) => n + balance(w, data.entries), 0);
  const events: { date: Date; title: string; icon: string; amount: number; bill?: Bill }[] = [];
  for (const b of data.bills)
    for (const d of nextDues(b, now, 3)) if (d <= last) events.push({ date: d, title: b.name, icon: b.icon, amount: -b.amount, bill: b });
  for (const job of data.settings.jobs)
    for (let d = nextPay(job, now); d <= last; d = nextPay(job, d))
      if (job.takeHome) events.push({ date: d, title: job.name, icon: 'briefcase', amount: job.takeHome });
  events.sort((a, b) => a.date.getTime() - b.date.getTime() || b.amount - a.amount);
  const points = Array.from({ length: days + 1 }, (_, i) => {
    const date = addDays(today, i);
    for (const e of events) if (dayKey(e.date) === dayKey(date)) money += e.amount;
    return { date, money };
  });
  const lowest = points.reduce((a, b) => (b.money < a.money ? b : a));
  return { points, events, lowest };
};

/** Adds the pay of every job for paydays that arrived since the last visit. */
export const paydayEntries = (data: Data, now: Date, id: () => string) => {
  const entries: Entry[] = [];
  const done: string[] = [];
  for (const job of data.settings.jobs) {
    const began = startOfDay(new Date(job.since));
    const list: Period[] = [];
    for (let p = periodFor(now, job); p.start > began && list.length < 60; p = previousPeriod(p, job)) list.unshift(p);
    for (const p of list) {
      const key = jobKey(job, p.key);
      if (data.settings.paydaysDone.includes(key)) continue;
      done.push(key);
      if (job.walletId && job.takeHome && !(job.start && p.key < job.start))
        entries.push({ id: id(), kind: 'income', title: job.name, amount: job.takeHome, category: 'salary', walletId: job.walletId, jobId: job.id, date: new Date(fromKey(p.key).setHours(8)).toISOString() });
    }
  }
  return { entries, done };
};
