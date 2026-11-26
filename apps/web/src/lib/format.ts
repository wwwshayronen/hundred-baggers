import type { Grade, Unit } from '@hb/shared';

export function money(v: number, opts: { compact?: boolean; sign?: boolean } = {}): string {
  const { compact = true, sign = false } = opts;
  const abs = Math.abs(v);
  let s: string;
  if (!compact || abs < 10_000) s = `$${Math.round(abs).toLocaleString('en-US')}`;
  else if (abs >= 1e12) s = `$${(abs / 1e12).toFixed(abs >= 1e13 ? 0 : 1)}T`;
  else if (abs >= 1e9) s = `$${(abs / 1e9).toFixed(abs >= 1e10 ? 0 : 1)}B`;
  else if (abs >= 1e6) s = `$${(abs / 1e6).toFixed(abs >= 1e7 ? 0 : 1)}M`;
  else s = `$${(abs / 1e3).toFixed(0)}K`;
  const prefix = v < 0 ? '−' : sign ? '+' : '';
  return prefix + s;
}

export const pct = (v: number, digits = 1, sign = false) =>
  `${v < 0 ? '−' : sign && v > 0 ? '+' : ''}${Math.abs(v).toFixed(digits)}%`;

export function formatValue(v: number | null, unit: Unit): string {
  if (v === null || Number.isNaN(v)) return '—';
  switch (unit) {
    case 'usd': return money(v);
    case 'pct': return pct(v);
    case 'x': return `${v.toFixed(1)}×`;
    case 'years': return `${v} yrs`;
    case 'count': return v.toLocaleString('en-US');
  }
}

export const gradeLabel: Record<Grade, string> = { good: 'Strong', ok: 'Okay', bad: 'Weak' };

export function relativeDay(iso: string): string {
  const d = new Date(iso);
  const days = Math.round((Date.now() - d.getTime()) / 864e5);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return d.toLocaleDateString('en-US', { day: 'numeric', month: 'short' });
}
