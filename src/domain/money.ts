const group = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/** Amounts are pesos. Centavos show only when there are any. */
export const peso = (n: number, opts: { sign?: boolean } = {}) => {
  const cents = Math.round(Math.abs(n) * 100);
  const rest = cents % 100;
  const text = `₱${group(Math.floor(cents / 100))}${rest ? `.${String(rest).padStart(2, '0')}` : ''}`;
  if (cents === 0) return text;
  return n < 0 ? `−${text}` : opts.sign ? `+${text}` : text;
};
export const short = (n: number) => (n >= 1000 ? `${Math.round(n / 100) / 10}k` : String(Math.round(n)));

/** Adds one keypad key to the amount being typed. */
export const typeKey = (value: string, key: string) => {
  if (key === 'del') return value.slice(0, -1);
  if (key === '.') return value.includes('.') ? value : `${value || '0'}.`;
  if (/\.\d\d$/.test(value)) return value;
  if (value.replace(/\D/g, '').length >= 9) return value;
  return value === '0' ? key : value + key;
};
export const showTyped = (value: string) => {
  const [whole, cents] = value.split('.');
  return `${group(Number(whole || 0))}${value.includes('.') ? `.${cents}` : ''}`;
};
export const toNumber = (value: string) => Number(value.replace(/[^\d.]/g, '')) || 0;
