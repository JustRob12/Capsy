import type { CategoryId } from './types';

const WORDS: [CategoryId, string, RegExp][] = [
  ['transport', 'Fare', /\b(fare|jeep(ney)?|tricycle|trike|bus|mrt|lrt|train|grab ?car|angkas|joyride|taxi|uv|parking|toll|gas(oline)?|fuel|ride|pamasahe)\b/i],
  ['groceries', 'Groceries', /\b(grocer(y|ies)|supermarket|market|palengke|puregold|robinsons supermarket|savemore|waltermart|landers|s&r|rice|vegetables?|eggs?|detergent)\b/i],
  ['food', 'Food', /\b(food|lunch|dinner|breakfast|merienda|snacks?|coffee|milk ?tea|jollibee|mcdo(nald'?s)?|chowking|mang inasal|starbucks|restaurant|cafe|pizza|burger|ulam|almusal|tanghalian|hapunan|foodpanda|grab ?food|bakery)\b/i],
  ['health', 'Medicine', /\b(medicine|gamot|doctor|clinic|hospital|dentist|check ?up|mercury|watsons|pharmacy|drugstore)\b/i],
  ['fun', 'Fun', /\b(movie|cinema|game|concert|netflix|spotify|drinks|beer|karaoke|bar)\b/i],
  ['shopping', 'Shopping', /\b(clothes|shoes|shopee|lazada|shirt|bag|gift|uniqlo|department store|sm store)\b/i],
  ['bills', 'Bill', /\b(electric(ity)?|meralco|water|maynilad|manila water|internet|wifi|pldt|converge|load|rent|globe|smart)\b/i],
];

export const guessCategory = (text: string): { category: CategoryId; title: string } => {
  for (const [category, title, re] of WORDS) if (re.test(text)) return { category, title };
  return { category: 'other', title: 'Expense' };
};

const SMALL: Record<string, number> = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
/** Turns "one hundred eighty five" into 185, and leaves everything else alone. */
export const wordsToDigits = (text: string) => {
  const out: string[] = [];
  let total = 0;
  let part = 0;
  let open = false;
  const close = () => {
    if (open) out.push(String(total + part));
    total = part = 0;
    open = false;
  };
  for (const raw of text.replace(/(\w)-(\w)/g, '$1 $2').split(/\s+/)) {
    const w = raw.toLowerCase().replace(/[^a-z]/g, '');
    if (w in SMALL && !/\d/.test(raw)) {
      part += SMALL[w];
      open = true;
    } else if (open && w === 'hundred') part *= 100;
    else if (open && w === 'thousand') {
      total += part * 1000;
      part = 0;
    } else {
      close();
      if (raw) out.push(raw);
    }
    if (open && /[,.;]$/.test(raw)) {
      close();
      out.push(',');
    }
  }
  close();
  return out.join(' ');
};

export type Spoken = { amount: number; title: string; category: CategoryId; walletHint?: string };
const HINT = /\b(?:from|using|with|via|through)\s+(?:my\s+|the\s+)?([a-z][a-z ]*)/i;
const NOISE = /\b(paid|pay|spent|spend|expense|add|bought|for|on|the|a|an|my|pesos?|php|and|both|i|to|of|was|is|it|today|at)\b/gi;

/** Reads "64 for the jeep and 185 for lunch, both from cash" as two entries. */
export const parseSpoken = (text: string): Spoken[] => {
  const clean = wordsToDigits(text.replace(/₱/g, ' ').replace(/(\d),(?=\d{3}\b)/g, '$1'));
  const hint = clean.match(HINT)?.[1].replace(/\b(both|and|today)\b.*/i, '').trim() || undefined;
  const body = clean.replace(new RegExp(HINT.source, 'gi'), ' ');
  const found = [...body.matchAll(/\d+(?:\.\d{1,2})?/g)].filter((m) => Number(m[0]) > 0);
  const amountFirst = !found.length || !body.slice(0, found[0].index).replace(NOISE, '').replace(/[^a-z]/gi, '');
  return found.map((m, i) => {
    const at = m.index!;
    const from = i ? found[i - 1].index! + found[i - 1][0].length : 0;
    const to = found[i + 1]?.index ?? body.length;
    const words = amountFirst ? body.slice(at + m[0].length, to) : body.slice(from, at);
    const guess = guessCategory(words);
    const name = words.replace(/[^\p{L}\s']/gu, ' ').replace(NOISE, ' ').replace(/\s+/g, ' ').trim();
    return { amount: Number(m[0]), title: name ? name[0].toUpperCase() + name.slice(1) : guess.title, category: guess.category, walletHint: hint };
  });
};

/** An exact name wins, so "cash" does not pick GCash. */
export const matchWallet = (wallets: { id: string; name: string; provider: string; sub?: string }[], hint?: string) => {
  const h = hint?.toLowerCase().trim();
  if (!h) return undefined;
  const names = (w: (typeof wallets)[number]) => [w.name, w.provider, w.sub].flatMap((n) => (n ? [n.toLowerCase()] : []));
  return (
    wallets.find((w) => names(w).includes(h)) ??
    wallets.find((w) => names(w).some((n) => ` ${h} `.includes(` ${n} `))) ??
    wallets.find((w) => names(w).some((n) => n.includes(h)))
  )?.id;
};

export type Receipt = { store: string; total: number; date?: Date; items: { name: string; amount: number }[]; category: CategoryId };
const MONEY = /(?:₱|php|p)?\s*(\d{1,3}(?:[, ]\d{3})+(?:[.,]\d{2})|\d+[.,]\d{2})(?!\d)/gi;
const money = (s: string) => Number(s.replace(/[, ](?=\d{3}(\D|$))/g, '').replace(',', '.'));
const TOTAL = /\b(grand\s*total|total\s*(due|amount|sales)?|amount\s*due)\b/i;
const NOT_TOTAL = /\b(sub\s*-?total|vat|tax|change|cash|tendered|discount|items?|qty|points|savings|less|exempt)\b/i;
const MONTH = 'jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec';

const readDate = (text: string, now: Date) => {
  const make = (y: number, m: number, d: number) => {
    const full = y < 100 ? 2000 + y : y;
    const date = new Date(full, m - 1, d);
    const real = date.getMonth() === m - 1 && date.getDate() === d;
    return real && date <= now && now.getTime() - date.getTime() < 400 * 86400000 ? date : undefined;
  };
  let m = text.match(/\b(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\b/);
  if (m) return make(+m[1], +m[2], +m[3]);
  m = text.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})\b/);
  if (m) return make(+m[3], +m[1], +m[2]) ?? make(+m[3], +m[2], +m[1]);
  m = text.match(new RegExp(`\\b(${MONTH})[a-z]*\\.?\\s+(\\d{1,2}),?\\s+(\\d{4})`, 'i'));
  if (m) return make(+m[3], MONTH.split('|').indexOf(m[1].toLowerCase()) + 1, +m[2]);
  return undefined;
};

/** Picks the store, date, items and total out of receipt lines, top to bottom. */
export const parseReceipt = (lines: string[], now = new Date()): Receipt | null => {
  const rows = lines.map((l) => l.trim()).filter(Boolean);
  const read = rows.map((text) => ({ text, values: [...text.matchAll(MONEY)].map((m) => money(m[1])) }));
  let total = 0;
  read.forEach((r, i) => {
    if (!TOTAL.test(r.text) || NOT_TOTAL.test(r.text)) return;
    const next = read[i + 1];
    const v = r.values.at(-1) ?? (next && !/[a-z]{3,}/i.test(next.text) ? next.values.at(-1) : undefined);
    if (v && v > total) total = v;
  });
  const items = read
    .filter((r) => r.values.length && !TOTAL.test(r.text) && !NOT_TOTAL.test(r.text))
    .map((r) => ({ name: r.text.replace(MONEY, ' ').replace(/[^\p{L}\d\s,&'-]/gu, ' ').replace(/\s+/g, ' ').trim(), amount: r.values.at(-1)! }))
    .filter((r) => /\p{L}{2,}/u.test(r.name));
  if (!total) total = Math.round(items.reduce((n, i) => n + i.amount, 0) * 100) / 100;
  if (!total) return null;
  const store = rows.find((r) => /\p{L}{3,}/u.test(r) && !/\b(official|sales|invoice|receipt|tin|vat|reg|tel|welcome)\b/i.test(r) && !/\d{4,}/.test(r)) ?? 'Receipt';
  return { store: store.slice(0, 40), total, date: readDate(rows.join('\n'), now), items: items.filter((i) => i.amount <= total), category: guessCategory(rows.join(' ')).category };
};

export type OcrLine = { text: string; x: number; y: number; height: number };
/** Text readers return columns apart. This joins pieces that sit on the same row. */
export const joinRows = (parts: OcrLine[]) => {
  const rows: OcrLine[][] = [];
  for (const p of [...parts].sort((a, b) => a.y - b.y)) {
    const row = rows.at(-1);
    const middle = p.y + p.height / 2;
    if (row && Math.abs(row[0].y + row[0].height / 2 - middle) < Math.max(row[0].height, p.height) * 0.55) row.push(p);
    else rows.push([p]);
  }
  return rows.map((r) => r.sort((a, b) => a.x - b.x).map((p) => p.text).join('  '));
};
