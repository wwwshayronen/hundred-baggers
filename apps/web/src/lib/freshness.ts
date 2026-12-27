import type { Report } from '@hb/shared';

/** How old research gets before we nudge the reader to re-check the numbers. */
export const STALE_AFTER_DAYS = 90;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * Turns a period label from a report ("2025", "FY2025", "Q3 2026", "2026-10") into a sortable
 * point in time: the END of that period, as a fractional year. Unknown shapes return null.
 */
export function periodEnd(label: string): number | null {
  const t = label.trim();
  let m = /^(\d{4})-(\d{1,2})$/.exec(t);
  if (m) return Number(m[1]) + Number(m[2]) / 12;
  m = /^Q([1-4])\s*(?:FY)?\s*'?(\d{4})$/i.exec(t) ?? /^(?:FY)?\s*(\d{4})\s*Q([1-4])$/i.exec(t);
  if (m) {
    const [q, y] = /^Q/i.test(t) ? [m[1], m[2]] : [m[2], m[1]];
    return Number(y) + Number(q) / 4;
  }
  m = /^(?:FY|H[12]\s*)?\s*'?(\d{4})$/i.exec(t);
  if (m) return Number(m[1]) + 1;
  return null;
}

/** Readable version of a period label: "2026-10" → "Oct 2026"; everything else is kept as written. */
export function prettyPeriod(label: string): string {
  const m = /^(\d{4})-(\d{1,2})$/.exec(label.trim());
  return m ? `${MONTHS[Number(m[2]) - 1] ?? m[2]} ${m[1]}` : label.trim();
}

/** The most recent period any metric history in the report covers, e.g. "Q3 2026". */
export function latestNumbersPeriod(report: Pick<Report, 'sections'>): string | null {
  let best: { label: string; at: number } | null = null;
  for (const s of report.sections) {
    for (const m of s.metrics) {
      const last = m.series?.[m.series.length - 1];
      if (!last) continue;
      const at = periodEnd(last.label);
      if (at !== null && (!best || at > best.at)) best = { label: last.label, at };
    }
  }
  return best?.label ?? null;
}

/** "globenewswire.com" from "https://www.globenewswire.com/news/…". Falls back to the raw url. */
export function sourceSite(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export function daysBetween(fromIso: string, now: Date): number {
  const from = new Date(fromIso);
  if (Number.isNaN(from.getTime())) return 0;
  const startOf = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.max(0, Math.round((startOf(now) - startOf(from)) / 864e5));
}

export function ageLabel(days: number): string {
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 14) return `${days} days ago`;
  if (days < 60) return `${Math.round(days / 7)} weeks ago`;
  if (days < 365) return `${Math.round(days / 30)} months ago`;
  const y = Math.round(days / 365);
  return y === 1 ? 'a year ago' : `${y} years ago`;
}

export function longDate(iso: string): string {
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00` : iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
}

export interface Freshness {
  /** Date of the original research. */
  researchedOn: string;
  researchedAgo: string;
  /** Latest "keep researching" day, when there is one. */
  lastDeepDive: { date: string; ago: string } | null;
  /** Days since the newest look at the company (original or latest deep dive). */
  daysSinceLastLook: number;
  stale: boolean;
  numbersThrough: string | null;
  priceThrough: string | null;
  metricCount: number;
  webResearchCount: number;
  sourceCount: number;
}

export function describeFreshness(report: Report, now = new Date()): Freshness {
  const dives = report.chapters.filter((c) => c.day > 1).sort((a, b) => a.date.localeCompare(b.date));
  const lastDive = dives[dives.length - 1];
  const researchedDays = daysBetween(report.createdAt, now);
  const diveDays = lastDive ? daysBetween(lastDive.date, now) : null;
  const daysSinceLastLook = diveDays === null ? researchedDays : Math.min(researchedDays, diveDays);
  const metrics = report.sections.flatMap((s) => s.metrics).filter((m) => m.value !== null);
  const lastPrice = report.priceHistory[report.priceHistory.length - 1];
  const numbersThrough = latestNumbersPeriod(report);
  return {
    researchedOn: longDate(report.createdAt),
    researchedAgo: ageLabel(researchedDays),
    lastDeepDive: lastDive && diveDays !== null ? { date: longDate(lastDive.date), ago: ageLabel(diveDays) } : null,
    daysSinceLastLook,
    stale: daysSinceLastLook > STALE_AFTER_DAYS,
    numbersThrough: numbersThrough ? prettyPeriod(numbersThrough) : null,
    priceThrough: lastPrice ? prettyPeriod(lastPrice.label) : null,
    metricCount: metrics.length,
    webResearchCount: metrics.filter((m) => m.source === 'web-research').length,
    sourceCount: report.sources.length,
  };
}

/** The one-line summary on the report: "Researched today · numbers to Q3 2026 · 9 sources". */
export function freshnessSummary(f: Freshness): string {
  return freshnessParts(f).join(' · ');
}

/** The summary's pieces, so the UI can keep each one from breaking across lines. */
export function freshnessParts(f: Freshness): string[] {
  const parts = [f.lastDeepDive ? `Updated ${f.lastDeepDive.ago}` : `Researched ${f.researchedAgo}`];
  if (f.numbersThrough) parts.push(`numbers to ${f.numbersThrough}`);
  parts.push(`${f.sourceCount} source${f.sourceCount === 1 ? '' : 's'}`);
  return parts;
}
