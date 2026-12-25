import { describe, expect, it } from 'vitest';
import { balance, billsIn, forecast, paydayEntries, periodFor, summarize, totals } from './budget';
import { dayKey } from './dates';
import { peso, showTyped, typeKey } from './money';
import { joinRows, parseReceipt, parseSpoken, wordsToDigits, matchWallet } from './parse';
import { sampleData } from './sample';
import { step, type TripState } from './trips';

const now = new Date(2026, 11, 22, 9, 41);
const rule = { schedule: 'twice' as const, payDays: [15, 30], fridayBefore: false };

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
    expect([s.income, s.bills, s.goals, s.spent, s.left, s.daysLeft, s.perDay]).toEqual([28500, 12210, 5000, 5050, 6240, 8, 780]);
  });
  it('matches the wallets in the design', () => {
    expect(data.wallets.map((w) => balance(w, data.entries))).toEqual([52000, 31450, 4860, 1930, -6120]);
    expect(totals(data.wallets, data.entries)).toEqual({ owned: 90240, owed: 6120, net: 84120 });
  });
  it('keeps the plan steady when a bill is paid', () => {
    const { bill, date } = billsIn(data.bills, periodFor(now, data.settings))[2];
    const paid = { ...data, bills: data.bills.map((b) => (b === bill ? { ...b, paid: [...b.paid, dayKey(date)] } : b)), entries: [...data.entries, { id: 'x', kind: 'expense' as const, title: bill.name, amount: bill.amount, category: 'bills' as const, walletId: bill.walletId, billId: bill.id, date: now.toISOString() }] };
    expect(summarize(paid, now).left).toBe(6240);
  });
  it('looks ahead 30 days', () => {
    const f = forecast(data, now);
    expect(f.points).toHaveLength(31);
    expect(f.points.at(-1)!.money - 90240).toBe(f.events.reduce((n, e) => n + e.amount, 0));
  });
});

describe('payday', () => {
  it('adds pay and deposits once per payday', () => {
    let i = 0;
    const data = { ...sampleData(now) };
    const later = new Date(2026, 11, 31);
    const first = paydayEntries(data, later, () => `n${i++}`);
    expect(first.done).toEqual(['2026-12-30']);
    expect(first.entries.map((e) => e.amount)).toEqual([28500, 2500, 2500]);
    const after = { ...data, settings: { ...data.settings, paydaysDone: [...data.settings.paydaysDone, ...first.done] }, entries: [...data.entries, ...first.entries] };
    expect(paydayEntries(after, later, () => 'z').entries).toEqual([]);
  });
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
