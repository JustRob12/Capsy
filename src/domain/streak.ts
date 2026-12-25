import { addDays, dayKey, fromKey } from './dates';
import type { Best, Settings } from './types';

/** The capsule fills up toward each of these, one after another. */
const MARKS = [7, 14, 30, 60, 100, 200, 365];

const runEnding = (days: Set<string>, end: Date): Best | null => {
  let d = end;
  while (days.has(dayKey(d))) d = addDays(d, -1);
  const from = addDays(d, 1);
  return from > end ? null : { count: Math.round((end.getTime() - from.getTime()) / 86400000) + 1, from: dayKey(from), to: dayKey(end) };
};

export type Streak = { count: number; level: number; goal: number; today: boolean; best?: Best; missed?: Date };
/** Yesterday's streak still counts until today is over. */
export const streakOf = (s: Pick<Settings, 'active' | 'best'>, now: Date): Streak => {
  const days = new Set(s.active);
  const end = fromKey(dayKey(now));
  const today = days.has(dayKey(end));
  const run = runEnding(days, today ? end : addDays(end, -1));
  const count = run?.count ?? 0;
  const goal = MARKS.find((m) => m >= count) ?? Math.ceil(count / 100) * 100;
  const last = s.active.at(-1);
  return { count, goal, level: count / goal, today, best: s.best, missed: !count && last ? addDays(fromKey(last), 1) : undefined };
};

/** Counts today. More than one action in a day still adds one. */
export const markDay = (s: Pick<Settings, 'active' | 'best'>, now: Date): Pick<Settings, 'active' | 'best'> => {
  const key = dayKey(now);
  if (s.active.includes(key)) return s;
  const active = [...s.active, key].sort().slice(-800);
  const run = runEnding(new Set(active), fromKey(key))!;
  return { active, best: run.count >= (s.best?.count ?? 0) ? run : s.best };
};
