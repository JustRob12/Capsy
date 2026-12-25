export const pad = (n: number) => String(n).padStart(2, '0');
export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const monthKey = (d: Date) => dayKey(d).slice(0, 7);
export const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const fromKey = (k: string) => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
};
/** Whole days from a to b. Rounded, so a clock change cannot shift the count. */
export const daysBetween = (a: Date, b: Date) => Math.round((startOfDay(b).getTime() - startOfDay(a).getTime()) / 86400000);
export const lastDayOfMonth = (y: number, m: number) => new Date(y, m + 1, 0).getDate();
/** The day in that month, or the last day when the month is shorter. */
export const dayInMonth = (y: number, m: number, day: number) => {
  const first = new Date(y, m, 1);
  return new Date(first.getFullYear(), first.getMonth(), Math.min(day, lastDayOfMonth(first.getFullYear(), first.getMonth())));
};

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const shortDate = (d: Date) => `${MONTHS[d.getMonth()].slice(0, 3)} ${d.getDate()}`;
export const longDate = (d: Date) => `${WEEKDAYS[d.getDay()]}, ${shortDate(d)}`;
export const fullDate = (d: Date) => `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
export const monthYear = (d: Date) => `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
export const nth = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')}`;
export const clock = (d: Date) => `${d.getHours() % 12 || 12}:${pad(d.getMinutes())} ${d.getHours() < 12 ? 'AM' : 'PM'}`;
export const relativeDay = (d: Date, now: Date) => {
  const n = daysBetween(d, now);
  return n === 0 ? 'Today' : n === 1 ? 'Yesterday' : longDate(d);
};
/** How a due date reads after a bill's name. */
export const dueWords = (n: number) => (n < 0 ? 'is overdue' : n === 0 ? 'is due today' : n === 1 ? 'is due tomorrow' : `is due in ${n} days`);
export const inDays = (n: number) => (n <= 0 ? 'Today' : n === 1 ? 'Tomorrow' : `In ${n} days`);
