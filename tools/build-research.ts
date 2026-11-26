/**
 * Validates research/drafts/<date>.json and writes research/<date>.json.
 *   node tools/build-research.ts 2026-11-27
 * No dependencies: runs with plain Node 22.18+ (TypeScript type stripping).
 */
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildPick, validateDraft, type ResearchDraft, type ResearchDrop } from '../packages/shared/src/research.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const date = process.argv[2];
if (!date) {
  console.error('usage: node tools/build-research.ts YYYY-MM-DD');
  process.exit(2);
}
const draftPath = join(root, 'research', 'drafts', `${date}.json`);
if (!existsSync(draftPath)) {
  console.error(`No draft at ${draftPath}`);
  process.exit(2);
}

let draft: ResearchDraft;
try {
  draft = JSON.parse(readFileSync(draftPath, 'utf8')) as ResearchDraft;
} catch (err) {
  console.error(`Draft is not valid JSON: ${(err as Error).message}`);
  process.exit(1);
}

const problems = validateDraft(draft);
if (problems.length) {
  console.error(`✗ ${problems.length} problem(s):\n- ${problems.join('\n- ')}`);
  process.exit(1);
}

// Deep dives must point at a report that exists in an earlier drop.
const known = new Set<string>();
for (const f of readdirSync(join(root, 'research'))) {
  if (/^\d{4}-\d{2}-\d{2}\.json$/.test(f)) {
    const drop = JSON.parse(readFileSync(join(root, 'research', f), 'utf8')) as ResearchDrop;
    for (const e of drop.picks ?? []) known.add(e.pick.id);
  }
}
const unknown = draft.deepDives.filter((d) => !known.has(d.reportId));
if (unknown.length) {
  console.error(`✗ deep dive for unknown reportId: ${unknown.map((d) => d.reportId).join(', ')}`);
  process.exit(1);
}

const drop: ResearchDrop = {
  date,
  picks: draft.picks.map((e) => ({ groups: e.groups, pick: buildPick(date, e.pick) })),
  deepDives: draft.deepDives,
};
const out = join(root, 'research', `${date}.json`);
writeFileSync(out, JSON.stringify(drop, null, 2) + '\n');
console.log(`✓ wrote research/${date}.json — ${drop.picks.map((e) => `${e.pick.ticker} (fit ${e.pick.fitScore}) for ${e.groups.join(', ')}`).join('; ') || 'no new picks'}; ${drop.deepDives.length} deep dive(s)`);
