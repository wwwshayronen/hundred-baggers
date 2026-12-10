/**
 * Prints what today's research run needs to know from earlier drops:
 * every report so far (id, ticker, one-liner, deep dives with their angle, angles not covered yet).
 * Per-group exclusions and users' open questions come from the queue.
 *   node tools/research-context.ts
 * Combine with the server's GET /api/public/queue (deep-dive requests from users).
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chapterAngles, DIG_ANGLES, MAX_GOAL_QUESTIONS } from '../packages/shared/src/index.ts';
import type { ResearchDrop } from '../packages/shared/src/research.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const files = readdirSync(join(root, 'research')).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
const drops = files.map((f) => JSON.parse(readFileSync(join(root, 'research', f), 'utf8')) as ResearchDrop);

const picks = drops.flatMap((d) => (d.picks ?? []).map((e) => e.pick));
const chapters = new Map<string, string[]>();
const angles = new Map<string, Set<string>>();
for (const d of drops) {
  for (const x of d.deepDives) {
    const a = chapterAngles({ day: 2, title: x.title, angle: x.angle });
    const goal = x.goal !== undefined ? ` · goal:${x.goal}` : '';
    chapters.set(x.reportId, [...(chapters.get(x.reportId) ?? []), `${d.date} [${a.join(', ') || '?'}${goal}]: ${x.title}`]);
    angles.set(x.reportId, new Set([...(angles.get(x.reportId) ?? []), ...a]));
  }
}

console.log(`Reports so far (${picks.length}): ${picks.map((p) => p.ticker).join(', ') || 'none'}\n`);
for (const p of picks) {
  console.log(`- ${p.id} · ${p.ticker} ${p.name} · fit ${p.fitScore}\n  ${p.oneLiner}`);
  p.mustGoRight.slice(0, MAX_GOAL_QUESTIONS).forEach((g, i) => console.log(`  goal:${i} — must go right: ${g}`));
  for (const c of chapters.get(p.id) ?? []) console.log(`  deep dive ${c}`);
  if (chapters.has(p.id)) console.log(`  angles not covered yet: ${DIG_ANGLES.filter((a) => !angles.get(p.id)?.has(a)).join(', ') || 'none — go deeper on the most-asked'}`);
}

// Tips answered so far: a repeat request within 30 days is answered from these automatically (and leaves the queue);
// an older one is checked again — start from the earlier verdict.
const tipLines = drops.flatMap((d) => (d.tipAnswers ?? []).map((t) => `- ${d.date} · ${t.keys.join(', ')} → ${t.verdict}${t.ticker ? ` (${t.ticker})` : ''}${t.reportId ? ` · ${t.reportId}` : ''}`));
if (tipLines.length) console.log(`\nTips answered so far (${tipLines.length}):\n${tipLines.join('\n')}`);
