import fs from 'node:fs/promises';
import path from 'node:path';
import { FieldValue, type Firestore } from 'firebase-admin/firestore';
import type { Report } from '@hb/shared';
import type { ResearchDrop } from '@hb/shared/research';
import { config } from '../config.ts';
import { paths } from '../firebase.ts';

/**
 * Loads research/<date>.json files committed by the daily Claude run into Firestore.
 * Runs on every boot (each push redeploys); already-loaded files are skipped.
 */
export async function ingestResearch(db: Firestore): Promise<string[]> {
  let files: string[];
  try {
    files = (await fs.readdir(config.researchDir)).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
  } catch {
    console.warn(`[ingest] no research dir at ${config.researchDir}`);
    return [];
  }

  const metaRef = db.doc(paths.ingestMeta);
  const done = new Set<string>(((await metaRef.get()).data()?.files as string[] | undefined) ?? []);
  const loaded: string[] = [];

  for (const file of files) {
    if (done.has(file)) continue;
    const drop = JSON.parse(await fs.readFile(path.join(config.researchDir, file), 'utf8')) as ResearchDrop;

    if (drop.pick) await db.doc(paths.report(drop.pick.id)).set(drop.pick);

    for (const dive of drop.deepDives) {
      await db.runTransaction(async (tx) => {
        const ref = db.doc(paths.report(dive.reportId));
        const snap = await tx.get(ref);
        if (!snap.exists) return console.warn(`[ingest] deep dive for missing report ${dive.reportId}`);
        const r = snap.data() as Report;
        const known = new Set(r.sources.map((s) => s.url));
        tx.update(ref, {
          chapters: [...r.chapters, {
            day: r.chapters.length + 1, date: drop.date, title: dive.title, body: dive.body,
            findings: dive.findings, scoreChange: dive.scoreChange,
          }],
          fitScore: Math.min(10, Math.max(0, Math.round((r.fitScore + dive.scoreChange) * 10) / 10)),
          bull: [...r.bull, ...(dive.newBull ?? [])],
          bear: [...r.bear, ...(dive.newBear ?? [])],
          sources: [...r.sources, ...(dive.sources ?? []).filter((s) => !known.has(s.url))],
        });
      });
    }

    await db.doc(paths.daily(drop.date)).set({
      date: drop.date,
      pickId: drop.pick?.id ?? null,
      deepDiveIds: drop.deepDives.map((d) => d.reportId),
      ingestedAt: FieldValue.serverTimestamp(),
    });
    await metaRef.set({ files: FieldValue.arrayUnion(file) }, { merge: true });
    loaded.push(file);
    console.log(`[ingest] ${file}: ${drop.pick ? `pick ${drop.pick.ticker}` : 'no pick'}, ${drop.deepDives.length} deep dive(s)`);
  }
  return loaded;
}
