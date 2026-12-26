import type { CategoryId, IncomePreset, Preset, Settings, WalletType } from './types';

export type Provider = { name: string; mark: string; color: string; card: string; type: WalletType; note: string };
// Letter marks are placeholders. Use official logos only with permission from each provider.
export const PROVIDERS: Provider[] = [
  { name: 'GCash', mark: 'G', color: '#0A5FD6', card: '#0A5FD6', type: 'E-bank', note: 'E-wallet' },
  { name: 'Maya', mark: 'M', color: '#0B8A50', card: '#0B8A50', type: 'E-bank', note: 'E-wallet' },
  { name: 'MariBank', mark: 'MB', color: '#EA5F00', card: '#EA5F00', type: 'E-bank', note: 'Digital bank' },
  { name: 'Wise', mark: 'W', color: '#0C8A4F', card: '#0C8A4F', type: 'E-bank', note: 'E-wallet' },
  { name: 'BPI', mark: 'BPI', color: '#94121B', card: '#A3161F', type: 'Bank', note: 'Bank' },
  { name: 'BDO', mark: 'BDO', color: '#12398A', card: '#12398A', type: 'Bank', note: 'Bank' },
  { name: 'GoTyme', mark: 'GT', color: '#1C7C93', card: '#1C7C93', type: 'E-bank', note: 'Digital bank' },
  { name: 'Metrobank', mark: 'MT', color: '#0B5CAB', card: '#0B5CAB', type: 'Bank', note: 'Bank' },
  { name: 'UnionBank', mark: 'UB', color: '#C96A10', card: '#C96A10', type: 'Bank', note: 'Bank' },
  { name: 'Landbank', mark: 'LB', color: '#1F7A3D', card: '#1F7A3D', type: 'Bank', note: 'Bank' },
  { name: 'RCBC', mark: 'RC', color: '#1B6FB3', card: '#1B6FB3', type: 'Bank', note: 'Bank' },
  { name: 'Security Bank', mark: 'SB', color: '#18705A', card: '#18705A', type: 'Bank', note: 'Bank' },
  { name: 'PNB', mark: 'PNB', color: '#1B3A7A', card: '#1B3A7A', type: 'Bank', note: 'Bank' },
  { name: 'ShopeePay', mark: 'SP', color: '#D6481F', card: '#D6481F', type: 'E-bank', note: 'E-wallet' },
  { name: 'Tonik', mark: 'TK', color: '#6A3FB5', card: '#6A3FB5', type: 'E-bank', note: 'Digital bank' },
];
export const POPULAR = 8;
export const CASH: Provider = { name: 'Cash', mark: '₱', color: '#5F6162', card: '#696B6C', type: 'Personal', note: 'Money on hand' };
const plain = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '').replace(/bank$/, '');
/** Finds the bank for a name, also when it is typed by hand, such as "Maribank" or "gcash". */
export const providerFor = (name: string): Provider =>
  PROVIDERS.find((p) => plain(p.name) === plain(name)) ?? (name === 'Cash' ? CASH : { name, mark: (name.trim()[0] ?? '?').toUpperCase(), color: '#5F6162', card: '#125E8A', type: 'Personal', note: 'Your own' });
/** A place the person named, which is not on the list of banks. */
export const isOwn = (name: string) => { const p = providerFor(name); return p !== CASH && !PROVIDERS.includes(p); };

export type Category = { id: CategoryId; name: string; icon: string };
export const CATEGORIES: Category[] = [
  { id: 'food', name: 'Food', icon: 'food' },
  { id: 'transport', name: 'Transport', icon: 'bus' },
  { id: 'groceries', name: 'Groceries', icon: 'cart' },
  { id: 'fun', name: 'Fun', icon: 'film' },
  { id: 'shopping', name: 'Shopping', icon: 'bag' },
  { id: 'health', name: 'Health', icon: 'medkit' },
  { id: 'bills', name: 'Bills', icon: 'bolt' },
  { id: 'other', name: 'Other', icon: 'tag' },
];
const EXTRA: Record<string, Category> = {
  salary: { id: 'salary', name: 'Income', icon: 'briefcase' },
  income: { id: 'income', name: 'Income', icon: 'peso' },
  savings: { id: 'savings', name: 'Savings', icon: 'target' },
};
/** Kinds of income to pick from. The ids start with "in-", so they never mix with what an expense is filed under. */
export const INCOMES: IncomePreset[] = [
  { id: 'in-salary', name: 'Salary', icon: 'briefcase' },
  { id: 'in-sideline', name: 'Sideline', icon: 'laptop' },
  { id: 'in-freelance', name: 'Freelance', icon: 'pencil' },
  { id: 'in-business', name: 'Business', icon: 'building' },
  { id: 'in-allowance', name: 'Allowance', icon: 'people' },
  { id: 'in-bonus', name: 'Bonus', icon: 'sparkles' },
  { id: 'in-gift', name: 'Gift', icon: 'gift' },
];
export const INCOME_ICONS = ['peso', 'briefcase', 'laptop', 'people', 'gift', 'heart', 'trend'];
export const isIncome = (id: CategoryId) => id.startsWith('in-') || !!EXTRA[id];
/** Budgets to start from, with a suggested amount for each cutoff. The later ones become categories of their own once added. */
export const READY_MADE: Preset[] = [
  { id: 'food', name: 'Food', icon: 'food', amount: 4500 },
  { id: 'transport', name: 'Transport', icon: 'bus', amount: 1800 },
  { id: 'groceries', name: 'Groceries', icon: 'cart', amount: 3000 },
  { id: 'milktea', name: 'Milk tea', icon: 'cup', amount: 800 },
  { id: 'load', name: 'Load and data', icon: 'phone', amount: 300 },
  { id: 'family', name: 'Family', icon: 'people', amount: 2000 },
  { id: 'shopping', name: 'Shopping', icon: 'bag', amount: 1000 },
  { id: 'utilities', name: 'Water and gas', icon: 'drop', amount: 600 },
  { id: 'gifts', name: 'Gifts', icon: 'gift', amount: 500 },
  { id: 'fun', name: 'Fun', icon: 'film', amount: 1500 },
  { id: 'health', name: 'Health', icon: 'medkit', amount: 1000 },
];
export const PRESET_ICONS = ['heart', 'cup', 'bag', 'people', 'gift', 'cart', 'car', 'laptop', 'film', 'medkit', 'plane', 'tag'];

// The store keeps this list in step with the saved presets, so any part of the app can name one.
let mine: Preset[] = [];
let incomes: IncomePreset[] = [];
export const setPresets = (list: Preset[], more: IncomePreset[] = []) => { mine = list; incomes = more; };
export const categoryFor = (id: CategoryId): Category => CATEGORIES.find((c) => c.id === id) ?? EXTRA[id] ?? INCOMES.find((c) => c.id === id) ?? incomes.find((c) => c.id === id) ?? mine.find((c) => c.id === id) ?? READY_MADE.find((c) => c.id === id) ?? CATEGORIES[7];
/** What an expense can be filed under: the built-in categories and every other budget. */
export const expenseCategories = (budgets: Settings['budgets'], also?: CategoryId): Category[] => {
  const more = [...Object.keys(budgets), ...(also ? [also] : [])].filter((id) => !CATEGORIES.some((c) => c.id === id) && !isIncome(id));
  return [...[...new Set(more)].map(categoryFor).filter((c) => c.id !== 'other'), ...CATEGORIES];
};
export const GOAL_ICONS = ['phone', 'plane', 'laptop', 'gift', 'car', 'home'];
export const BILL_ICONS = ['bolt', 'wifi', 'drop', 'phone', 'home', 'car', 'film', 'heart'];
