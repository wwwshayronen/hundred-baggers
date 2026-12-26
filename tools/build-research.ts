/**
 * Validates research/drafts/<date>.json and writes research/<date>.json.
 *   node tools/build-research.ts 2026-11-27
 * No dependencies: runs with plain Node 22.18+ (TypeScript type stripping).
 */
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildPick, reportIdFor, validateDraft, type ResearchDraft, type ResearchDrop } from '../packages/shared/src/research.ts';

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
const known = new Map<string, string[]>(); // report id → its "must go right" list
for (const f of readdirSync(join(root, 'research'))) {
  if (/^\d{4}-\d{2}-\d{2}\.json$/.test(f)) {
    const drop = JSON.parse(readFileSync(join(root, 'research', f), 'utf8')) as ResearchDrop;
    for (const e of drop.picks ?? []) known.set(e.pick.id, e.pick.mustGoRight ?? []);
  }
}
const unknown = draft.deepDives.filter((d) => !known.has(d.reportId));
if (unknown.length) {
  console.error(`✗ deep dive for unknown reportId: ${unknown.map((d) => d.reportId).join(', ')}`);
  process.exit(1);
}
// An on-track check must point at an item the report actually lists.
const badGoal = draft.deepDives.filter((d) => d.goal !== undefined && d.goal >= (known.get(d.reportId)?.length ?? 0));
if (badGoal.length) {
  console.error(`✗ goal points past the report's mustGoRight list: ${badGoal.map((d) => `${d.reportId} goal ${d.goal}`).join(', ')}`);
  process.exit(1);
}

// A "researched" tip answer must open a real report: an earlier one, or a pick in this draft.
const todays = new Set(draft.picks.map((e) => reportIdFor(date, e.pick.ticker)));
const noReport = (draft.tipAnswers ?? []).filter((t) => t.verdict === 'researched' && !known.has(t.reportId!) && !todays.has(t.reportId!));
if (noReport.length) {
  console.error(`✗ tip answer points at a report that doesn't exist: ${noReport.map((t) => t.reportId).join(', ')} — add the pick (groups may be []) or use an earlier report id`);
  process.exit(1);
}

const drop: ResearchDrop = {
  date,
  picks: draft.picks.map((e) => ({ groups: e.groups, pick: buildPick(date, e.pick) })),
  deepDives: draft.deepDives,
  ...(draft.tipAnswers?.length ? { tipAnswers: draft.tipAnswers } : {}),
};
const out = join(root, 'research', `${date}.json`);
writeFileSync(out, JSON.stringify(drop, null, 2) + '\n');
console.log(`✓ wrote research/${date}.json — ${drop.picks.map((e) => `${e.pick.ticker} (fit ${e.pick.fitScore}) for ${e.groups.join(', ') || 'a tip'}`).join('; ') || 'no new picks'}; ${drop.deepDives.length} deep dive(s); ${drop.tipAnswers?.length ?? 0} tip answer(s)`);
