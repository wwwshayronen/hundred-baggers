import type { Report } from '@hb/shared';
import { formatValue } from './format.ts';
import { localMoney, localValue } from './localMoney.ts';
import { GLOSSARY } from './glossary.ts';

/**
 * A self-contained Markdown brief the user can paste into another AI agent
 * to keep exploring. Includes the data, the reasoning, open questions and sources.
 */
export function buildOverview(r: Report): string {
  const lines: string[] = [];
  const local = localMoney(r);
  const push = (...l: string[]) => lines.push(...l);

  push(
    `# ${r.name} (${r.ticker}) — 100-bagger research brief`,
    `_${r.exchange}${r.sector ? ` · ${r.sector}` : ''} · researched ${r.createdAt.slice(0, 10)} · fit score ${r.fitScore}/10_`,
    '',
    ...(r.whatTheyDo ? [`**What they do:** ${r.whatTheyDo}`, ''] : []),
    `**The idea:** ${r.oneLiner}`,
    '',
    '## The story',
    r.story,
    '',
    '## 100-bagger checklist',
    ...r.checklist.map((c) => `- ${c.status === 'pass' ? '✅' : c.status === 'fail' ? '❌' : '❔'} **${c.label}** — ${c.note}`),
    '',
    '## Key numbers',
    ...(local ? [`_${r.ticker} reports in ${local.name}. Headline numbers and histories are in US dollars${local.rate ? `, converted at $${local.rate} per ${local.symbol}` : ''}._`, ''] : []),
  );
  for (const s of r.sections) {
    push(`### ${s.title} — ${s.verdict}`);
    for (const m of s.metrics) {
      const own = localValue(m, local);
      push(`- **${m.label}** (${GLOSSARY[m.key].term}): ${formatValue(m.value, m.unit)}${own ? ` (≈ ${own})` : ''} — ${m.explain}`);
      if (m.series?.length) {
        const unit = m.key === 'shareCount' ? 'usd' : m.unit;
        const fmt = (v: number) => (m.key === 'shareCount' ? `${v.toFixed(1)}M sh` : formatValue(v, unit));
        push(`  - History: ${m.series.map((p) => `${p.label}: ${fmt(p.value)}`).join(', ')}`);
      }
    }
    push('');
  }
  const t = r.twinEngines;
  push(
    '## Twin engines (earnings growth × valuation)',
    `Earnings growth: ${t.earningsGrowthPct ?? '—'}%/yr · multiple now ${t.multipleNow ?? '—'}× → fair ${t.multipleFair ?? '—'}×`,
    t.explain,
    '',
    '## Bull case', ...r.bull.map((b) => `- ${b}`), '',
    '## Bear case', ...r.bear.map((b) => `- ${b}`), '',
    '## What must go right', ...r.mustGoRight.map((b) => `- ${b}`), '',
    '## Kill switches (sell if…)', ...r.killSwitches.map((b) => `- ${b}`), '',
  );
  if (r.chapters.length > 1) {
    push('## Deep-dive days');
    for (const c of r.chapters.slice(1)) push(`### Day ${c.day}: ${c.title}`, c.body, ...c.findings.map((f) => `- ${f}`), '');
  }
  push(
    '## Sources', ...r.sources.map((s) => `- [${s.title}](${s.url})`), '',
    '---',
    'Please act as a skeptical investment analyst. Verify the numbers above against primary sources,',
    'tell me what this brief gets wrong or leaves out, and list the 3 questions I should answer before',
    'putting a significant amount of money into this stock for 10+ years.',
  );
  return lines.join('\n');
}
