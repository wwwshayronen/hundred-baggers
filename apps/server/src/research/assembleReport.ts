import { randomUUID } from 'node:crypto';
import { METRIC_META, SECTION_TITLES, type Metric, type MetricKey, type Report, type Section, type SectionId } from '@hb/shared';
import { computeMetrics, gradeMetric, type RawMetrics } from '../data/computeMetrics.ts';
import type { Fundamentals } from '../data/FundamentalsProvider.ts';
import type { Draft } from './schemas.ts';

const SECTION_ORDER: SectionId[] = ['growth', 'profitability', 'safety', 'price', 'owners'];

/**
 * Merges Claude's written analysis with provider numbers.
 * Provider numbers win; Claude's researched numbers fill the gaps.
 */
export function assembleReport(draft: Draft, f: Fundamentals | null, why: string): Report {
  const provider: RawMetrics = f ? computeMetrics(f) : {};
  const fromClaude = new Map(draft.metrics.map((m) => [m.key, m]));

  const merged: RawMetrics = {};
  for (const key of Object.keys(METRIC_META) as MetricKey[]) {
    const p = provider[key];
    const c = fromClaude.get(key);
    merged[key] = p && p.value !== null ? p : { value: c?.value ?? null, series: c?.series };
  }

  const metrics: Metric[] = (Object.keys(METRIC_META) as MetricKey[]).map((key) => {
    const meta = METRIC_META[key];
    const m = merged[key]!;
    return {
      key,
      label: meta.label,
      unit: meta.unit,
      value: m.value,
      series: m.series?.length ? m.series : undefined,
      grade: gradeMetric(key, m.value, merged),
      explain: fromClaude.get(key)?.explain ?? '',
      source: provider[key]?.value != null ? 'data-provider' : 'web-research',
    };
  });

  const sections: Section[] = SECTION_ORDER.map((id) => {
    const s = draft.sections.find((x) => x.id === id);
    return {
      id,
      title: SECTION_TITLES[id],
      verdict: s?.verdict ?? '',
      grade: s?.grade ?? 'ok',
      metrics: metrics.filter((m) => METRIC_META[m.key].section === id),
    };
  });

  const now = new Date().toISOString();
  return {
    id: randomUUID(),
    createdAt: now,
    ticker: draft.ticker.toUpperCase(),
    name: f?.name || draft.name,
    exchange: f?.exchange || draft.exchange,
    sector: f?.sector || draft.sector,
    oneLiner: draft.oneLiner,
    story: draft.story,
    fitScore: Math.round(draft.fitScore * 10) / 10,
    checklist: draft.checklist,
    sections,
    twinEngines: draft.twinEngines,
    priceHistory: f?.priceHistory ?? [],
    bull: draft.bull,
    bear: draft.bear,
    mustGoRight: draft.mustGoRight,
    killSwitches: draft.killSwitches,
    sources: draft.sources,
    chapters: [{ day: 1, date: now.slice(0, 10), title: 'Why Claude picked it', body: why, findings: [], scoreChange: 0 }],
    status: 'new',
  };
}
