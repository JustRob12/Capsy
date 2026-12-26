import { describe, expect, it } from 'vitest';
import { balance, balances, billsIn, daysOf, dueSoon, editJob, forecast, goalBalance, mainJob, movePayday, moveRange, lastPart, nextDues, openParts, partsLeft, partsPaid, nextPay, nextPays, partOfPay, paydayEntries, perMonth, periodFor, reschedule, periodWord, summarize, totalNote, totals, upcoming } from './budget';
import { categoryFor, expenseCategories, providerFor, setPresets } from './catalog';
import { walletLabel, type Bill, type Entry } from './types';
import { addDays, dayKey, fromKey } from './dates';
import { peso, showTyped, typeKey } from './money';
import { joinRows, parseReceipt, parseSpoken, wordsToDigits, matchWallet } from './parse';
import { qrPath, readQr } from './qr';
import { sampleData } from './sample';
import { markDay, streakOf } from './streak';
import { step, type TripState } from './trips';
import { upgrade } from './upgrade';

const now = new Date(2026, 11, 22, 9, 41);
const rule = { schedule: 'twice' as const, payDays: [15, 30], fridayBefore: false };

describe('bills due soon', () => {
  const bill = (dueDay: number, more = {}) => ({ id: `b${dueDay}`, name: 'Bill', icon: 'bolt', amount: 100, dueDay, walletId: '', paid: [] as string[], ...more });
  const p = periodFor(now, rule);
  const days = (list: ReturnType<typeof dueSoon>) => list.map((x) => dayKey(x.date));
  it('starts 3 days before the due date, not 4', () => {
    expect(days(dueSoon([bill(26), bill(25), bill(22)], p, now))).toEqual(['2026-12-22', '2026-12-25']);
  });
  it('looks past the cutoff, keeps late bills and drops paid ones', () => {
    expect(days(dueSoon([bill(1)], periodFor(new Date(2026, 11, 29), rule), new Date(2026, 11, 29)))).toEqual(['2027-01-01']);
    expect(days(dueSoon([bill(20), bill(24, { paid: ['2026-12-24'] })], p, now))).toEqual(['2026-12-20']);
  });
  it('skips paid months and months before the bill was added', () => {
    expect(nextDues(bill(24, { paid: ['2026-12-24'] }), now, 2).map(dayKey)).toEqual(['2027-01-24', '2027-02-24']);
    expect(nextDues(bill(24, { from: '2027-01-01' }), now, 1).map(dayKey)).toEqual(['2027-01-24']);
  });
});

describe('banks typed by hand', () => {
  it('finds the bank whatever the spelling', () => {
    expect(['Maribank', 'gcash', 'Gotyme Bank', 'security bank', 'bpi'].map((n) => providerFor(n).name)).toEqual(['MariBank', 'GCash', 'GoTyme', 'Security Bank', 'BPI']);
    expect(['Bank', 'Pag-IBIG', 'Cash'].map((n) => providerFor(n).name)).toEqual(['Bank', 'Pag-IBIG', 'Cash']);
  });
});

describe('subscriptions', () => {
  const yearly = { id: 'y', name: 'Canva', icon: 'repeat', amount: 2400, dueDay: 28, month: 11, walletId: '', paid: [] as string[], sub: true };
  it('sets a yearly one aside only in the cutoff when it renews', () => {
    expect(billsIn([yearly], periodFor(now, rule)).map((b) => dayKey(b.date))).toEqual(['2026-12-28']);
    expect(billsIn([yearly], periodFor(new Date(2027, 0, 20), rule))).toEqual([]);
    expect(nextDues({ ...yearly, paid: ['2026-12-28'] }, now, 2).map(dayKey)).toEqual(['2027-12-28', '2028-12-28']);
  });
  it('counts a yearly one as a twelfth of its price each month', () => {
    expect(perMonth(yearly)).toBe(200);
    expect(perMonth({ ...yearly, month: undefined })).toBe(2400);
  });
  it('waits for the first payment, such as after a free trial', () => {
    const trial = { ...yearly, month: undefined, dueDay: 25, from: '2027-02-25' };
    expect(billsIn([trial], periodFor(now, rule))).toEqual([]);
    expect(upcoming([trial, yearly], periodFor(now, rule), now).map((b) => dayKey(b.date))).toEqual(['2026-12-28', '2027-02-25']);
  });
});

describe('wallet QR codes', () => {
  const tlv = (id: string, v: string) => `${id}${String(v.length).padStart(2, '0')}${v}`;
  const code = (kind: string) => tlv('00', '01') + tlv('01', kind) + tlv('27', tlv('00', 'com.example.p2p') + tlv('01', 'SAMPLE')) + tlv('53', '608') + tlv('58', 'PH') + tlv('59', 'Sample Person') + tlv('63', 'ABCD');
  it('reads the name on a payment code, and knows one-time codes', () => {
    expect(readQr(code('11'))).toEqual({ payment: true, name: 'Sample Person', once: false });
    expect(readQr(code('12')).once).toBe(true);
    expect(readQr('https://example.com/pay')).toEqual({ payment: false, name: undefined, once: false });
  });
  it('draws a square code of a valid size', () => {
    const { d, size } = qrPath(code('11'));
    expect((size - 17) % 4).toBe(0);
    expect(d.startsWith('M0 0h7v1h-7z')).toBe(true);
  });
});

describe('pay periods', () => {
  it('runs from one payday to the day before the next', () => {
    const p = periodFor(now, rule);
    expect([p.key, dayKey(p.end), p.days]).toEqual(['2026-12-15', '2026-12-29', 15]);
  });
  it('starts on payday itself', () => expect(periodFor(new Date(2026, 11, 30), rule).key).toBe('2026-12-30'));
  it('uses the last day of February', () => expect(periodFor(new Date(2027, 2, 3), rule).key).toBe('2027-02-28'));
  it('pays on Friday when payday is a weekend', () => expect(periodFor(new Date(2026, 7, 14), { ...rule, fridayBefore: true }).key).toBe('2026-08-14'));
  it('works for monthly and weekly pay', () => {
    expect(periodFor(new Date(2026, 11, 10), { schedule: 'monthly', payDays: [31], fridayBefore: false }).key).toBe('2026-11-30');
    expect(periodFor(now, { schedule: 'weekly', payDays: [5], fridayBefore: false }).key).toBe('2026-12-18');
  });
  it('covers every day of two years without gaps', () => {
    for (const fridayBefore of [true, false])
      for (let i = 0; i < 730; i++) {
        const d = new Date(2026, 0, 1 + i);
        const p = periodFor(d, { ...rule, fridayBefore });
        expect(d >= p.start && d <= p.end).toBe(true);
      }
  });
});

describe('the numbers on Home', () => {
  const data = sampleData(now);
  it('matches the design', () => {
    const s = summarize(data, now);
    expect([s.income, s.bills, s.spent, s.left, s.daysLeft, s.perDay]).toEqual([28500, 12210, 5050, 11240, 8, 1405]);
    expect(data.goals.map((g) => goalBalance(g, data.wallets, data.entries))).toEqual([31450, 52000, 84120]);
    expect(streakOf(data.settings, now)).toMatchObject({ count: 12, goal: 14, today: true });
  });
  it('matches the wallets in the design', () => {
    expect(data.wallets.map((w) => balance(w, data.entries))).toEqual([52000, 31450, 4860, 1930, -6120]);
    expect(totals(data.wallets, data.entries)).toEqual({ owned: 90240, owed: 6120, net: 84120 });
  });
  it('keeps the plan steady when a bill is paid', () => {
    const { bill, date } = billsIn(data.bills, periodFor(now, mainJob(data.settings)))[2];
    const paid = { ...data, bills: data.bills.map((b) => (b === bill ? { ...b, paid: [...b.paid, dayKey(date)] } : b)), entries: [...data.entries, { id: 'x', kind: 'expense' as const, title: bill.name, amount: bill.amount, category: 'bills' as const, walletId: bill.walletId, billId: bill.id, date: now.toISOString() }] };
    expect(summarize(paid, now).left).toBe(11240);
  });
  it('looks ahead 30 days', () => {
    const f = forecast(data, now);
    expect(f.points).toHaveLength(31);
    expect(f.points.at(-1)!.money - 90240).toBe(f.events.reduce((n, e) => n + e.amount, 0));
  });
});

describe('without a job', () => {
  const base = sampleData(now);
  const data = { ...base, settings: { ...base.settings, jobs: [] } };
  it('runs by calendar month and plans no pay', () => {
    const s = summarize(data, now);
    expect([s.hasJob, s.period.key, dayKey(s.period.end), s.pay]).toEqual([false, '2026-12-01', '2026-12-31', 0]);
    expect([periodWord(data.settings), periodWord(base.settings)]).toEqual(['month', 'cutoff']);
    expect(paydayEntries(data, new Date(2027, 1, 3), () => 'x')).toEqual({ entries: [], done: [] });
    expect(forecast(data, now).events.every((e) => e.amount < 0)).toBe(true);
  });
  it('shows the last 15 days, today included', () => {
    const days = daysOf(data.entries, addDays(fromKey('2026-12-22'), -14), 15);
    expect([days[0].key, days[14].key]).toEqual(['2026-12-08', '2026-12-22']);
    expect(days[7].came).toBe(28500);
  });
  it('says what is owed, or how many wallets there are', () => {
    expect(totalNote(totals(data.wallets, data.entries), 5, peso)).toBe('₱90,240 minus ₱6,120 owed');
    expect(totalNote({ owned: 10, owed: 0, net: 10 }, 1, peso)).toBe('In 1 wallet');
  });
});

describe('jobs and paydays', () => {
  const data = sampleData(now);
  const [studio, cafe] = data.settings.jobs;
  it('adds the pay of each job once', () => {
    let i = 0;
    const later = new Date(2026, 11, 31);
    const first = paydayEntries(data, later, () => `n${i++}`);
    expect(first.done).toEqual(['j-studio:2026-12-30', 'j-cafe:2026-12-26']);
    expect(first.entries.map((e) => [e.title, e.amount, e.walletId])).toEqual([['Brightleaf Studio', 28500, 'w-bpi'], ['Night Owl Café', 4500, 'w-gcash']]);
    const after = { ...data, settings: { ...data.settings, paydaysDone: [...data.settings.paydaysDone, ...first.done] }, entries: [...data.entries, ...first.entries] };
    expect(paydayEntries(after, later, () => 'z').entries).toEqual([]);
    // Only the pay from the other job is extra money in this cutoff.
    expect(summarize(after, new Date(2026, 11, 27)).income).toBe(33000);
  });
  it('lists the next payday of every job', () => expect(nextPays(data.settings, now).map((p) => [p.job.name, dayKey(p.date)])).toEqual([['Night Owl Café', '2026-12-26'], ['Brightleaf Studio', '2026-12-30']]));
  it('does not count paydays before the first day at work', () => {
    const start = '2027-01-10';
    expect(dayKey(nextPay({ ...studio, start }, now))).toBe('2027-01-15');
    expect(paydayEntries({ ...data, settings: { ...data.settings, jobs: [{ ...studio, start }] } }, new Date(2026, 11, 31), () => 'n').entries).toEqual([]);
  });
  it('moves one payday, and back', () => {
    const moved = movePayday(studio, new Date(2026, 11, 29), false, now)!;
    expect([dayKey(nextPay(moved, now)), dayKey(nextPay(moved, new Date(2026, 11, 29)))]).toEqual(['2026-12-29', '2027-01-15']);
    expect(summarize({ ...data, settings: { ...data.settings, jobs: [moved, cafe] } }, now).perDay).toBe(1605);
    const again = movePayday(moved, new Date(2026, 11, 28), false, now)!;
    expect(again.moved).toEqual([{ from: '2026-12-30', to: '2026-12-28' }]);
    expect(movePayday(again, new Date(2026, 11, 30), false, now)!.moved).toEqual([]);
  });
  it('moves every payday and keeps this cutoff', () => {
    const moved = movePayday(studio, new Date(2026, 11, 29), true, now)!;
    expect(moved.payDays).toEqual([15, 29]);
    expect(periodFor(now, moved).key).toBe('2026-12-15');
    expect(movePayday(studio, new Date(2027, 0, 15), true, now)).toBeNull();
  });
  it('keeps the first day of the cutoff for every schedule change', () => {
    const rules = [{ schedule: 'twice' as const, payDays: [5, 20] }, { schedule: 'monthly' as const, payDays: [10] }, { schedule: 'weekly' as const, payDays: [2] }];
    for (const r of rules)
      for (const fridayBefore of [true, false]) {
        const next = reschedule(studio, { ...r, fridayBefore }, now);
        expect(periodFor(now, next).key).toBe('2026-12-15');
        expect(nextPay(next, now) > now).toBe(true);
        for (let i = 0; i < 400; i++) {
          const d = addDays(new Date(2026, 11, 1), i);
          const p = periodFor(d, next);
          expect(d >= p.start && d <= p.end).toBe(true);
        }
      }
  });
  it('offers only days between the last payday and the one after next', () => {
    const r = moveRange(studio, now, false);
    expect([dayKey(r.from), dayKey(r.to)]).toEqual(['2026-12-22', '2027-01-14']);
    expect(dayKey(moveRange(studio, new Date(2026, 11, 30), false).from)).toBe('2026-12-31');
  });
  it('shows income on the day it came', () => {
    const e: Entry = { id: 'i', kind: 'income', title: 'Gift', amount: 700, category: 'income', walletId: data.wallets[0].id, date: now.toISOString() };
    const day = (list: Entry[]) => summarize({ ...data, entries: list }, now).byDay.find((d) => d.key === dayKey(now))!;
    expect([day([...data.entries, e]).came - day(data.entries).came, day([...data.entries, e]).spent - day(data.entries).spent]).toEqual([700, 0]);
  });
  it('leaves every balance alone when a bill has no wallet', () => {
    const paid: Entry = { id: 'n', kind: 'expense', title: 'Dues', amount: 900, category: 'bills', walletId: '', billId: 'b', date: now.toISOString() };
    const after = [...data.entries, paid];
    expect(totals(data.wallets, after)).toEqual(totals(data.wallets, data.entries));
    expect(summarize({ ...data, entries: after }, now).spent).toBe(5050);
  });
  it('renames past pay with the job', () => {
    const r = editJob(data, studio, { ...studio, name: 'Brightleaf Inc.' }, now);
    expect([r.job.name, r.entries.filter((e) => e.jobId === studio.id).map((e) => e.title)]).toEqual(['Brightleaf Inc.', ['Brightleaf Inc.']]);
  });
  it('corrects a wrong first setup as if it was typed right', () => {
    const wrong = { ...studio, payDays: [10, 25], takeHome: 2850, since: addDays(now, -1).toISOString() };
    const part = partOfPay(wrong, addDays(now, -1));
    const fresh = { ...data, entries: [], settings: { ...data.settings, jobs: [wrong], carried: { [part.key]: part.amount } } };
    const { job, carried } = editJob(fresh, wrong, { ...wrong, payDays: [15, 30], takeHome: 28500 }, now);
    const right = partOfPay({ ...studio }, addDays(now, -1));
    expect(carried).toEqual({ [right.key]: right.amount });
    expect(summarize({ ...fresh, settings: { ...fresh.settings, jobs: [job], carried } }, now).income).toBe(17100);
    expect(job.kept).toBeUndefined();
  });
  it('plans only the rest of a cutoff joined partway', () => expect(partOfPay(studio, now)).toEqual({ key: 'j-studio:2026-12-15', amount: 15200 - 28500 }));
});

describe('streak', () => {
  const none = { active: [], best: undefined };
  const on = (keys: string[]) => keys.reduce((s, k) => ({ ...s, ...markDay(s, fromKey(k)) }), none as Parameters<typeof markDay>[0]);
  it('starts at zero and counts a day once', () => {
    expect(streakOf(none, now)).toMatchObject({ count: 0, level: 0, today: false });
    expect(streakOf(on(['2026-12-22', '2026-12-22']), now)).toMatchObject({ count: 1, goal: 7, today: true });
  });
  it('waits until the day is over', () => expect(streakOf(on(['2026-12-20', '2026-12-21']), now)).toMatchObject({ count: 2, today: false }));
  it('resets after a missed day and keeps the best', () => {
    const s = on(['2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20']);
    const r = streakOf(s, now);
    expect([r.count, r.level, dayKey(r.missed!)]).toEqual([0, 0, '2026-12-21']);
    expect(streakOf({ ...s, ...markDay(s, now) }, now)).toMatchObject({ count: 1, best: { count: 4, from: '2026-12-17', to: '2026-12-20' } });
  });
  it('is full at 7 and then fills toward 14', () => {
    const s = on(Array.from({ length: 8 }, (_, i) => dayKey(addDays(now, i - 7))));
    expect(streakOf(s, now)).toMatchObject({ count: 8, goal: 14 });
    expect(streakOf(s, addDays(now, -1))).toMatchObject({ count: 7, level: 1 });
  });
});

describe('data from the first version', () => {
  const { jobs: _, presets: _p, active: _a, hidden: _h, ...settings } = sampleData(now).settings;
  const old = {
    ...sampleData(now),
    entries: [
      { id: 'pay', kind: 'income', title: 'Salary', amount: 28500, category: 'salary', walletId: 'w-bpi', date: '2026-12-15T00:00:00.000Z' },
      { id: 'put', kind: 'goal', title: 'Siargao trip', amount: 2500, category: 'savings', walletId: 'w-bpi', date: '2026-12-15T00:00:00.000Z' },
    ],
    settings: { ...settings, schedule: 'twice' as const, payDays: [15, 30], fridayBefore: true, takeHome: 28500, payWalletId: 'w-bpi', carried: { '2026-12-15': 100 }, paydaysDone: ['2026-12-15'] },
  };
  const data = upgrade(old);
  it('turns the payday setup into a job and drops goal deposits', () => {
    expect(data.settings.jobs).toMatchObject([{ id: 'job-1', takeHome: 28500, walletId: 'w-bpi', main: true }]);
    expect(data.entries).toMatchObject([{ id: 'pay', jobId: 'job-1' }]);
    expect(data.settings).toMatchObject({ carried: { 'job-1:2026-12-15': 100 }, paydaysDone: ['job-1:2026-12-15'], active: [], presets: [] });
    expect('takeHome' in data.settings).toBe(false);
    expect(summarize(data, now).income).toBe(28600);
  });
  it('leaves new data alone', () => expect(upgrade(data)).toEqual(data));
});

describe('money', () => {
  it('formats', () => expect([peso(1234567), peso(-6120), peso(28500, { sign: true }), peso(12.5), peso(0)]).toEqual(['₱1,234,567', '−₱6,120', '+₱28,500', '₱12.50', '₱0']));
  it('types', () => {
    expect(['2', '4', '8', '.', '5', '0', '9'].reduce(typeKey, '')).toBe('248.50');
    expect([showTyped(''), showTyped('1200'), showTyped('0.')]).toEqual(['0', '1,200', '0.']);
  });
});

describe('spoken entries', () => {
  it('reads two amounts and the wallet', () =>
    expect(parseSpoken('Paid 64 for the jeep and 185 for lunch, both from cash')).toMatchObject([
      { amount: 64, category: 'transport', walletHint: 'cash' },
      { amount: 185, category: 'food', title: 'Lunch', walletHint: 'cash' },
    ]));
  it('reads the amount after the word', () => expect(parseSpoken('lunch 185, coffee 165')).toMatchObject([{ amount: 185, title: 'Lunch' }, { amount: 165, title: 'Coffee' }]));
  it('reads the example command', () => expect(parseSpoken('expense 160 on fare')).toMatchObject([{ amount: 160, title: 'Fare', category: 'transport' }]));
  it('reads number words', () => {
    expect(wordsToDigits('one thousand two hundred fifty for groceries')).toBe('1250 for groceries');
    expect(parseSpoken('1,311 at the market')).toMatchObject([{ amount: 1311, category: 'groceries' }]);
  });
  it('finds nothing without an amount', () => expect(parseSpoken('hello there')).toEqual([]));
});

describe('receipts', () => {
  it('reads store, date, items and total', () => {
    const r = parseReceipt(['NEIGHBORHOOD MARKET', 'Sales Invoice', '12/18/2026 7:12 PM', 'Rice, 5 kg  312.00', 'Chicken  286.00', 'Vegetables 174.00', 'Eggs, 12  129.00', 'Household 410.00', 'Subtotal 1,170.54', 'VAT 140.46', 'TOTAL  1,311.00', 'CASH 1,500.00', 'CHANGE 189.00'], now)!;
    expect([r.store, r.total, r.items.length, r.category, dayKey(r.date!)]).toEqual(['NEIGHBORHOOD MARKET', 1311, 5, 'groceries', '2026-12-18']);
  });
  it('joins columns that belong to one row', () =>
    expect(joinRows([{ text: 'TOTAL', x: 0, y: 100, height: 20 }, { text: '95.00', x: 300, y: 104, height: 20 }, { text: 'Bread', x: 0, y: 60, height: 20 }])).toEqual(['Bread', 'TOTAL  95.00']));
  it('takes a total on the next line', () => expect(parseReceipt(['Cafe Uno', 'Amount due', '₱ 95.00'], now)!.total).toBe(95));
  it('gives up on text without prices', () => expect(parseReceipt(['hello', 'world'], now)).toBeNull());
});

describe('matchWallet', () => {
  const list = [{ id: 'g', name: 'Everyday wallet', provider: 'GCash' }, { id: 'c', name: 'Cash', provider: 'Cash' }];
  it('tells cash from GCash', () => expect(['cash', 'gcash', 'my everyday', 'gcash wallet', undefined].map((h) => matchWallet(list, h?.replace('my ', '')))).toEqual(['c', 'g', 'g', 'g', undefined]));
});

describe('trips', () => {
  const run = (points: [number, number, number][], km = 5) => {
    let state: TripState = {};
    const out = [];
    for (const [lat, lon, min] of points) {
      const r = step(state, { lat, lon, at: min * 60000 }, km);
      state = r.state;
      if (r.arrival) out.push(r.arrival);
    }
    return out;
  };
  const makati = [14.5547, 121.0244] as const;
  const qc = [14.676, 121.0437] as const;
  it('asks once, after arriving', () => {
    const trips = run([[...makati, 0], [...makati, 30], [14.6, 121.03, 35], [14.64, 121.04, 40], [...qc, 46], [...qc, 50], [...qc, 54], [...qc, 70]]);
    expect(trips).toHaveLength(1);
    expect([trips[0].leftAt / 60000, trips[0].arrivedAt / 60000, Math.round(trips[0].km)]).toEqual([30, 46, 14]);
  });
  it('counts a stop when the next news is about leaving it', () => {
    const trips = run([[...makati, 0], [14.6, 121.03, 35], [...qc, 40], [14.65, 121.04, 200], [...makati, 206], [...makati, 220]]);
    expect(trips.map((t) => t.arrivedAt / 60000)).toEqual([40, 206]);
  });
  it('stays quiet for short trips and moving traffic', () => {
    expect(run([[...makati, 0], [14.57, 121.03, 20], [14.57, 121.03, 40]])).toHaveLength(0);
    expect(run([[...makati, 0], [14.6, 121.03, 4], [14.65, 121.04, 9], [14.7, 121.05, 14]])).toHaveLength(0);
  });
});

describe('installments', () => {
  const phone: Bill = { id: 'p', name: 'Phone', icon: 'phone', amount: 1850, dueDay: 31, walletId: '', paid: [], from: '2026-12-31', parts: { count: 12, before: 5 } };
  const pay = (b: Bill, n: number) => Array.from({ length: n }).reduce<Bill>((x) => ({ ...x, paid: [...x.paid, dayKey(openParts(x)[0])] }), b);
  it('counts what is left and when it ends, also in short months', () => {
    expect([partsPaid(phone), partsLeft(phone), dayKey(lastPart(phone))]).toEqual([5, 7, '2027-06-30']);
    expect(openParts(phone).map(dayKey)).toEqual(['2026-12-31', '2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30', '2027-05-31', '2027-06-30']);
  });
  it('stops after the last payment', () => {
    const done = pay(phone, 7);
    expect([partsLeft(done), openParts(done), nextDues(done, now, 3), perMonth(done), upcoming([done], periodFor(now, rule), now)]).toEqual([0, [], [], 0, []]);
    expect(nextDues(pay(phone, 6), now, 3).map(dayKey)).toEqual(['2027-06-30']);
  });
  it('keeps the end when the next payment moves to another day', () => {
    const moved: Bill = { ...pay(phone, 2), dueDay: 5, from: '2027-02-05' };
    expect([partsLeft(moved), openParts(moved).map(dayKey).at(0), dayKey(lastPart(moved))]).toEqual([5, '2027-02-05', '2027-06-05']);
  });
  it('keeps a missed payment open after its cutoff', () => {
    const late: Bill = { ...phone, dueDay: 10, from: '2026-12-10' };
    expect(dueSoon([late], periodFor(now, rule), now).map((x) => dayKey(x.date))).toEqual(['2026-12-10']);
    expect(upcoming([late], periodFor(now, rule), now).map((x) => dayKey(x.date))).toEqual(['2026-12-10']);
  });
  it('sets one aside in the cutoff when it is due', () => {
    const d = sampleData(now);
    const soon: Bill = { ...phone, dueDay: 23, from: '2026-12-23' };
    expect(summarize(d, now).bills + 1850).toBe(summarize({ ...d, bills: [...d.bills, soon] }, now).bills);
  });
});

describe('wallet names and income presets', () => {
  const data = sampleData(now);
  it('reads every balance in one pass', () => expect([...balances(data.wallets, data.entries).values()]).toEqual(data.wallets.map((w) => balance(w, data.entries))));
  it('turns an old name into a subtitle once', () => {
    const [w, cash] = data.wallets;
    const old = { ...data, wallets: [{ ...w, name: 'Trip money', sub: undefined }, { ...cash, name: cash.provider, sub: undefined }] };
    const up = upgrade(old);
    expect(up.wallets.map(walletLabel)).toEqual(['MariBank, Trip money', cash.provider]);
    expect(upgrade(up).wallets).toEqual(up.wallets);
  });
  it('keeps the names of income, away from expenses', () => {
    setPresets([], [{ id: 'in-x', name: 'Tutoring', icon: 'heart', gone: true }]);
    expect([categoryFor('in-x').name, categoryFor('in-sideline').name]).toEqual(['Tutoring', 'Sideline']);
    expect(expenseCategories({}, 'in-x').some((c) => c.id === 'in-x')).toBe(false);
    setPresets([]);
  });
});
