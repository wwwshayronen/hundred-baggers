/**
 * Prints what today's research run needs to know from earlier drops:
 * every report so far (id, ticker, one-liner, deep dives). Per-group exclusions come from the queue.
 *   node tools/research-context.ts
 * Combine with the server's GET /api/public/queue (deep-dive requests from users).
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ResearchDrop } from '../packages/shared/src/research.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const files = readdirSync(join(root, 'research')).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
const drops = files.map((f) => JSON.parse(readFileSync(join(root, 'research', f), 'utf8')) as ResearchDrop);

const picks = drops.flatMap((d) => (d.picks ?? []).map((e) => e.pick));
const chapters = new Map<string, string[]>();
for (const d of drops) for (const x of d.deepDives) chapters.set(x.reportId, [...(chapters.get(x.reportId) ?? []), `${d.date}: ${x.title}`]);

console.log(`Reports so far (${picks.length}): ${picks.map((p) => p.ticker).join(', ') || 'none'}\n`);
for (const p of picks) {
  console.log(`- ${p.id} · ${p.ticker} ${p.name} · fit ${p.fitScore}\n  ${p.oneLiner}`);
  for (const c of chapters.get(p.id) ?? []) console.log(`  deep dive ${c}`);
}
