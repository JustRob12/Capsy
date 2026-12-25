import { toQR } from '../vendor/toqr';

/** Splits the "id, length, value" pieces that payment codes are made of. Returns nothing if the text is not one. */
const pieces = (text: string) => {
  const out: Record<string, string> = {};
  let i = 0;
  while (i < text.length) {
    const size = /^\d{4}$/.test(text.slice(i, i + 4)) ? Number(text.slice(i + 2, i + 4)) : 0;
    if (!size || i + 4 + size > text.length) return;
    out[text.slice(i, i + 2)] = text.slice(i + 4, i + 4 + size);
    i += 4 + size;
  }
  return out;
};

export type QrInfo = { payment: boolean; name?: string; once: boolean };
/** Reads what a payment code says about itself, such as the name on it. Other codes are kept too, without details. */
export const readQr = (data: string): QrInfo => {
  const p = pieces(data);
  const payment = p?.['00'] === '01';
  return { payment, name: (payment && p?.['59']?.trim()) || undefined, once: payment && p?.['01'] === '12' };
};

/** Draws the code as one path, with the empty border that scanners need. */
export const qrPath = (data: string) => {
  // The lowest repair level leaves the biggest dots, and a phone screen has no smudges to repair.
  const dots = toQR(data, 1);
  const n = Math.sqrt(dots.length);
  let d = '';
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      if (!dots[y * n + x]) continue;
      const from = x;
      while (x + 1 < n && dots[y * n + x + 1]) x++;
      d += `M${from} ${y}h${x + 1 - from}v1h${from - x - 1}z`;
    }
  return { d, size: n };
};
