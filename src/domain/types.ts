export type WalletType = 'Bank' | 'E-bank' | 'Personal';
/** A built-in category, a ready-made budget, or a preset the person made. */
export type CategoryId = 'food' | 'transport' | 'groceries' | 'fun' | 'bills' | 'health' | 'shopping' | 'other' | 'salary' | 'income' | 'savings' | (string & {});

/** Only the text inside the code is kept. The app draws the code again from it. */
export type WalletQr = { data: string; name?: string; added: string };
export type Wallet = {
  id: string;
  provider: string;
  /** The title on the card, usually the name of the bank. */
  name: string;
  /** What it is for, such as Shopping or Travel. Empty when there is nothing to say. */
  sub?: string;
  type: WalletType;
  last4?: string;
  color: string;
  /** Balance when the wallet was added. Entries move it from there. */
  opening: number;
  credit?: boolean;
  dueDay?: number;
  qr?: WalletQr;
  /** File name of a picture the person chose as the logo. */
  logo?: string;
  createdAt: string;
};

/** Tells two wallets of the same bank apart. */
export const walletLabel = (w: Pick<Wallet, 'name' | 'sub'>) => (w.sub ? `${w.name}, ${w.sub}` : w.name);
export const labelOf = (wallets: Wallet[], id?: string) => {
  const w = wallets.find((x) => x.id === id);
  return w && walletLabel(w);
};

export type Trip = { from: string; to: string; leftAt: string; arrivedAt: string };

export type Entry = {
  id: string;
  kind: 'expense' | 'income' | 'transfer';
  title: string;
  amount: number;
  category: CategoryId;
  walletId: string;
  toWalletId?: string;
  /** The job this pay came from. */
  jobId?: string;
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
  /** Empty when no wallet is chosen: paying it is logged, but no balance changes. */
  walletId: string;
  paid: string[];
  /** Due dates before this day are ignored, so a new bill does not start out overdue. */
  from?: string;
  /** A subscription: a bill with its own place in Plan. */
  sub?: boolean;
  /** The service whose logo is shown, from the list in services.ts. */
  service?: string;
  /** Paid once a year, in this month (0 is January). Without it, paid every month. */
  month?: number;
  /** An installment: how many payments there are in all, and how many were made before it was added here. */
  parts?: { count: number; before: number; to?: string };
};
/** A goal has no money of its own. It follows the balance of one wallet, or of all of them. */
export const ALL_WALLETS = 'all';
export type Goal = { id: string; name: string; icon: string; target: number; walletId: string; photo?: string; createdAt: string };

export type PaySchedule = 'twice' | 'monthly' | 'weekly';
export type PayRule = {
  schedule: PaySchedule;
  /** Days of the month, or one weekday (0 to 6) for a weekly schedule. */
  payDays: number[];
  fridayBefore: boolean;
  /** Single paydays that came on another day. */
  moved?: { from: string; to: string }[];
  /** The cutoff that was running when the schedule changed keeps its first day. */
  kept?: { start: string; until: string };
};
export type Job = PayRule & {
  id: string;
  name: string;
  /** First day at work, as a day key. Paydays before it are not counted. */
  start?: string;
  takeHome: number;
  walletId?: string;
  /** Spending resets on the payday of the main job. */
  main?: boolean;
  /** Paydays after this moment are added on their own. */
  since: string;
};
export type Preset = { id: string; name: string; icon: string; amount: number; /** Deleted, but old entries still need its name. */ gone?: boolean };
/** A kind of income the person made, with what it usually brings. */
export type IncomePreset = { id: string; name: string; icon: string; amount?: number; walletId?: string; gone?: boolean };
export type Best = { count: number; from: string; to: string };

export type Look = 'light' | 'dark' | 'auto';
export type ThemeName = 'Orange' | 'Ocean' | 'Leaf' | 'Berry' | 'Violet';

export type Settings = {
  onboarded: boolean;
  name: string;
  capsule: string;
  jobs: Job[];
  look: Look;
  theme: ThemeName;
  budgets: Partial<Record<CategoryId, number>>;
  /** Presets the person made. */
  presets: Preset[];
  incomePresets: IncomePreset[];
  /** Money carried into a cutoff, by job and first day. */
  carried: Record<string, number>;
  /** Paydays already handled, by job and day, so pay is added once. */
  paydaysDone: string[];
  recapSeen?: string;
  lock: boolean;
  hideBalances: boolean;
  /** Amounts on Home and Wallets are hidden right now. */
  hidden: boolean;
  /** The large amount on Home. Without a job it is always the total. */
  homeView: 'spend' | 'total';
  /** How the wallets are shown on Wallets. */
  walletView: 'grid' | 'list';
  /** Days with at least one action, oldest first. */
  active: string[];
  best?: Best;
  /** The day the first-day message was shown. */
  streakSeen?: string;
  reminders: { bills: boolean; daily: boolean; log: boolean; recap: boolean };
  trips: { on: boolean; km: number; muted: string[]; usual: Record<string, number> };
  startedAt?: string;
  lastBackup?: string;
};

export type Data = { wallets: Wallet[]; entries: Entry[]; bills: Bill[]; goals: Goal[]; settings: Settings };
