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
    if (drop.pick) known.add(drop.pick.id);
  }
}
const unknown = draft.deepDives.filter((d) => !known.has(d.reportId));
if (unknown.length) {
  console.error(`✗ deep dive for unknown reportId: ${unknown.map((d) => d.reportId).join(', ')}`);
  process.exit(1);
}

const drop: ResearchDrop = {
  date,
  pick: draft.pick ? buildPick(date, draft.pick) : null,
  deepDives: draft.deepDives,
};
const out = join(root, 'research', `${date}.json`);
writeFileSync(out, JSON.stringify(drop, null, 2) + '\n');
console.log(`✓ wrote research/${date}.json — ${drop.pick ? `pick ${drop.pick.ticker} (${drop.pick.id}), fit ${drop.pick.fitScore}` : 'no new pick'}; ${drop.deepDives.length} deep dive(s)`);
