import type { Metric, Report } from '@hb/shared';
import { money } from './format.ts';

/**
 * Some companies report in pounds, euros or złoty. The research keeps that money in its sentences and turns the
 * big numbers into US dollars (research/GUIDE.md), so one screen can say "£10.5M of cash" next to "$14M".
 * This finds the currency and the exchange rate the research itself used, so the two can be shown as one amount.
 * No rate is ever guessed: without a stated one, there's a note but no converted amount.
 */
interface Currency {
  /** As written next to an amount. */
  symbol: string;
  name: string;
  /** Written after the number: "180M zł". */
  after?: boolean;
  /** An amount in this currency, wherever it's written. */
  mark: RegExp;
  /** What can follow "$1.28 per …". */
  unit: string;
}

const CURRENCIES: Currency[] = [
  { symbol: '£', name: 'British pounds', mark: /£/, unit: '£|(?:British )?pounds?|GBP' },
  { symbol: '€', name: 'euros', mark: /€/, unit: '€|euros?|EUR' },
  { symbol: 'C$', name: 'Canadian dollars', mark: /\bC\$/, unit: 'C\\$|Canadian dollars?|CAD' },
  { symbol: 'A$', name: 'Australian dollars', mark: /\bA\$/, unit: 'A\\$|Australian dollars?|AUD' },
  { symbol: 'zł', name: 'Polish złoty', after: true, mark: /\d\s?(?:million |billion |[MB] ?)?zł/, unit: 'zł|z[łl]ot(?:y|ys|ych)|PLN' },
  { symbol: '₪', name: 'Israeli shekels', mark: /₪/, unit: '₪|(?:Israeli )?shekels?|ILS|NIS' },
  { symbol: 'SEK', name: 'Swedish kronor', mark: /\bSEK\b/, unit: 'SEK|(?:Swedish )?kron(?:a|or)' },
  { symbol: 'NOK', name: 'Norwegian kroner', mark: /\bNOK\b/, unit: 'NOK|(?:Norwegian )?kroner?' },
  { symbol: 'DKK', name: 'Danish kroner', mark: /\bDKK\b/, unit: 'DKK|(?:Danish )?kroner?' },
  { symbol: 'CHF', name: 'Swiss francs', mark: /\bCHF\b/, unit: 'CHF|(?:Swiss )?francs?' },
];

export interface LocalMoney {
  symbol: string;
  name: string;
  after: boolean;
  /** US dollars for one unit, as stated in the research; null when it doesn't say. */
  rate: number | null;
}

/** The currency this company reports in, when that isn't US dollars. */
export function localMoney(report: Pick<Report, 'sections'>): LocalMoney | null {
  const texts = report.sections.flatMap((s) => [s.verdict, ...s.metrics.map((m) => m.explain ?? '')]);
  const used = CURRENCIES
    .map((c) => ({ c, n: texts.filter((t) => c.mark.test(t)).length }))
    // A US company can mention a foreign amount or two; one that reports in it does so all over its numbers.
    .filter(({ n }) => n >= 3)
    .sort((a, b) => b.n - a.n)[0]?.c;
  if (!used) return null;
  return { symbol: used.symbol, name: used.name, after: !!used.after, rate: statedRate(texts, used) };
}

/** "converted at about $1.278 per £" → 1.278; "at about 0.1006 USD per NOK" → 0.1006. Only where the text is about converting, so a price per pound isn't a rate. */
function statedRate(texts: string[], c: Currency): number | null {
  const n = '(\\d+(?:\\.\\d+)?)';
  const re = new RegExp(`(?:convert|\\brate\\b|\\bat )[^$]{0,60}?(?:\\$\\s?${n}|\\b${n}\\s?(?:USD|US dollars?))\\s+per\\s+(?:${c.unit})(?![\\wł])`, 'i');
  for (const t of texts) {
    const found = t.match(re);
    const rate = Number(found?.[1] ?? found?.[2]);
    if (rate > 0) return rate;
  }
  return null;
}

const SCALES: [number, string][] = [[1e9, 'B'], [1e6, 'M'], [1e3, 'K']];

/** 27_770_000 → "£27.8M", "NOK 27.8M" or "27.8M zł". Three digits, like the research writes them. */
export function formatLocal(v: number, m: LocalMoney): string {
  const abs = Number(Math.abs(v).toPrecision(3));
  const [div, suffix] = SCALES.find(([s]) => abs >= s) ?? [1, ''];
  const num = `${Number((abs / div).toPrecision(3))}${suffix}`;
  return `${v < 0 ? '−' : ''}${m.after ? `${num} ${m.symbol}` : `${m.symbol}${/^[A-Z]{3}$/.test(m.symbol) ? ' ' : ''}${num}`}`;
}

const SCALE_WORDS: Record<string, number> = { bn: 1e9, billion: 1e9, b: 1e9, m: 1e6, mn: 1e6, million: 1e6, k: 1e3 };

/** Every amount a text gives in this currency, in units. */
function amountsIn(text: string, m: LocalMoney): number[] {
  const sym = m.symbol.replace('$', '\\$');
  const num = '(\\d[\\d,]*(?:\\.\\d+)?)\\s?(bn|billion|mn|million|[bmk])\\b';
  const re = new RegExp(m.after ? `${num}\\s?${sym}` : `${sym}\\s?${num}`, 'gi');
  return [...text.matchAll(re)].map((x) => Number(x[1]!.replace(/,/g, '')) * SCALE_WORDS[x[2]!.toLowerCase()]!);
}

/**
 * A dollar number in the company's own money, or null when there's nothing to add.
 * The research rounds ("about £240M"), so when its sentence names the same amount, that wording wins.
 */
export function localValue(metric: Pick<Metric, 'unit' | 'value' | 'explain'>, m: LocalMoney | null): string | null {
  if (!m?.rate || metric.unit !== 'usd' || !metric.value) return null;
  const v = metric.value / m.rate;
  const near = amountsIn(metric.explain ?? '', m)
    .map((a) => ({ a, off: Math.abs(a / Math.abs(v) - 1) }))
    .filter(({ off }) => off <= 0.02)
    .sort((x, y) => x.off - y.off)[0];
  return formatLocal(near ? Math.sign(v) * near.a : v, m);
}

/** "£10M is about $13M" — a yardstick for every other amount in the text. */
export const yardstick = (m: LocalMoney): string | null => (m.rate ? `${formatLocal(10e6, m)} is about ${money(10e6 * m.rate).replace('.0', '')}` : null);

const PENCE = /\b\d[\d,]*(?:\.\d+)?p\b/;

/** Does this text give an amount in the company's own money (pence count for pounds)? */
const usesMoney = (text: string, m: LocalMoney) =>
  CURRENCIES.find((c) => c.symbol === m.symbol)!.mark.test(text) || (m.symbol === '£' && PENCE.test(text));

/**
 * One line for text that uses the company's money; null when it doesn't. Away from the report's own tabs (practice,
 * Today, a deep dive), `who` says whose money it is: "KORA reports in British pounds (£): £10M is about $13M."
 */
export function moneyLine(texts: string[], m: LocalMoney | null, who?: string): string | null {
  if (!m || !texts.some((t) => usesMoney(t, m))) return null;
  const pence = m.symbol === '£' ? texts.join('\n').match(PENCE)?.[0] : undefined;
  const y = yardstick(m);
  const start = who ? `${who} reports in ${m.name} (${m.symbol})` : `Amounts in ${m.symbol} are ${m.name}`;
  return `${start}${y ? `: ${y}` : ''}.${pence ? ` An amount like ${pence} is in pence: 100p is £1.` : ''}`;
}
