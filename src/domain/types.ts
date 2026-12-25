export type WalletType = 'Bank' | 'E-bank' | 'Personal';
export type CategoryId = 'food' | 'transport' | 'groceries' | 'fun' | 'bills' | 'health' | 'shopping' | 'other' | 'salary' | 'income' | 'savings';

export type Wallet = {
  id: string;
  provider: string;
  name: string;
  type: WalletType;
  last4?: string;
  color: string;
  /** Balance when the wallet was added. Entries move it from there. */
  opening: number;
  credit?: boolean;
  dueDay?: number;
  createdAt: string;
};

export type Trip = { from: string; to: string; leftAt: string; arrivedAt: string };

export type Entry = {
  id: string;
  kind: 'expense' | 'income' | 'transfer' | 'goal';
  title: string;
  amount: number;
  category: CategoryId;
  walletId: string;
  toWalletId?: string;
  goalId?: string;
  billId?: string;
  note?: string;
  trip?: Trip;
  /** Local date and time, ISO 8601. */
  date: string;
};

export type Bill = {
  id: string;
  name: string;
  icon: string;
  amount: number;
  dueDay: number;
  walletId: string;
  paid: string[];
  /** Due dates before this day are ignored, so a new bill does not start out overdue. */
  from?: string;
};
export type Goal = { id: string; name: string; icon: string; target: number; each: number; walletId: string; photo?: string; createdAt: string };

export type PaySchedule = 'twice' | 'monthly' | 'weekly';
export type Look = 'light' | 'dark' | 'auto';
export type ThemeName = 'Orange' | 'Ocean' | 'Leaf' | 'Berry' | 'Violet';

export type Settings = {
  onboarded: boolean;
  name: string;
  capsule: string;
  schedule: PaySchedule;
  /** Days of the month, or one weekday (0 to 6) for a weekly schedule. */
  payDays: number[];
  fridayBefore: boolean;
  takeHome: number;
  payWalletId?: string;
  look: Look;
  theme: ThemeName;
  budgets: Partial<Record<CategoryId, number>>;
  carried: Record<string, number>;
  /** Paydays already handled, so pay and goal deposits are added once. */
  paydaysDone: string[];
  recapSeen?: string;
  lock: boolean;
  hideBalances: boolean;
  reminders: { bills: boolean; daily: boolean; log: boolean; recap: boolean };
  trips: { on: boolean; km: number; muted: string[]; usual: Record<string, number> };
  startedAt?: string;
  lastBackup?: string;
};

export type Data = { wallets: Wallet[]; entries: Entry[]; bills: Bill[]; goals: Goal[]; settings: Settings };
