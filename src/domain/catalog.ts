import type { CategoryId, WalletType } from './types';

export type Provider = { name: string; mark: string; color: string; card: string; type: WalletType; note: string };
// Letter marks are placeholders. Use official logos only with permission from each provider.
export const PROVIDERS: Provider[] = [
  { name: 'GCash', mark: 'G', color: '#0A5FD6', card: '#0A5FD6', type: 'E-bank', note: 'E-wallet' },
  { name: 'Maya', mark: 'M', color: '#0B8A50', card: '#0B8A50', type: 'E-bank', note: 'E-wallet' },
  { name: 'MariBank', mark: 'MB', color: '#EA5F00', card: '#EA5F00', type: 'E-bank', note: 'Digital bank' },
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
export const POPULAR = 6;
export const CASH: Provider = { name: 'Cash', mark: '₱', color: '#5F6162', card: '#696B6C', type: 'Personal', note: 'Money on hand' };
export const providerFor = (name: string): Provider =>
  PROVIDERS.find((p) => p.name === name) ?? (name === 'Cash' ? CASH : { name, mark: (name.trim()[0] ?? '?').toUpperCase(), color: '#5F6162', card: '#125E8A', type: 'Personal', note: 'Your own' });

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
export const categoryFor = (id: CategoryId) => CATEGORIES.find((c) => c.id === id) ?? EXTRA[id] ?? CATEGORIES[7];
export const GOAL_ICONS = ['phone', 'plane', 'laptop', 'gift', 'car', 'home'];
export const BILL_ICONS = ['bolt', 'wifi', 'drop', 'phone', 'home', 'car', 'film', 'heart'];
