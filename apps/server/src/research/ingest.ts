import fs from 'node:fs/promises';
import path from 'node:path';
import { FieldValue, type Firestore } from 'firebase-admin/firestore';
import { pickForReader, usesDefaultFilters, type Report } from '@hb/shared';
import type { ResearchDrop } from '@hb/shared/research';
import { config } from '../config.ts';
import { paths } from '../firebase.ts';
import { loadAudience } from './audience.ts';
import { answerTips, storeTipAnswers } from './tips.ts';

/**
 * Loads research/<date>.json files committed by the daily Claude run into Firestore,
 * then gives each user their own day: the pick made for their filter group, or —
 * if they asked Claude to keep researching — the new chapters instead.
 * Runs on every boot; already-loaded files are skipped.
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
    if (done.has(file)) {
      await backfill(db, file);
      continue;
    }
    const drop = JSON.parse(await fs.readFile(path.join(config.researchDir, file), 'utf8')) as ResearchDrop;

    const pickForGroup = new Map<string, Report>();
    for (const { groups, pick } of drop.picks ?? []) {
      await db.doc(paths.report(pick.id)).set(pick);
      groups.forEach((g) => pickForGroup.set(g, pick));
    }
    for (const dive of drop.deepDives) await appendChapter(db, drop.date, dive);
    await storeTipAnswers(db, drop);

    // Fan out: each user's own daily feed.
    const audience = await loadAudience(db);
    const dived = new Set(drop.deepDives.map((d) => d.reportId));
    const batch = db.batch();
    let users = 0;
    for (const a of audience) {
      const deepDiveIds = a.deepDiveIds.filter((id) => dived.has(id));
      const pick = a.deepDiveIds.length ? undefined : pickForReader(pickForGroup, a.group, usesDefaultFilters(a.settings));
      if (!pick && !deepDiveIds.length) continue;
      batch.set(db.doc(`users/${a.uid}/daily/${drop.date}`), { date: drop.date, pickId: pick?.id ?? null, deepDiveIds });
      if (pick) batch.set(db.doc(`users/${a.uid}`), { seenTickers: FieldValue.arrayUnion(pick.ticker) }, { merge: true });
      users++;
    }
    batch.set(db.doc(paths.daily(drop.date)), {
      date: drop.date,
      picks: (drop.picks ?? []).map((e) => ({ reportId: e.pick.id, groups: e.groups })),
      deepDiveIds: [...dived],
      users,
      ingestedAt: FieldValue.serverTimestamp(),
    });
    batch.set(metaRef, { files: FieldValue.arrayUnion(file) }, { merge: true });
    await batch.commit();

    loaded.push(file);
    console.log(`[ingest] ${file}: ${(drop.picks ?? []).map((e) => e.pick.ticker).join(', ') || 'no picks'}, ${dived.size} deep dive(s), ${drop.tipAnswers?.length ?? 0} tip answer(s), ${users} user feed(s)`);
    // Silent for weeks once (Dec 2026): research arrived every day and reached nobody.
    if (!users && audience.length) console.warn(`[ingest] ${file}: reached none of ${audience.length} user(s). Was the queue read? Pick groups: ${[...pickForGroup.keys()].join(', ') || 'none'}`);
  }
  // Every boot: send stored answers to everyone still waiting on that company (new answers and repeat questions).
  await answerTips(db).catch((err) => console.error('[tips] could not send answers', err));
  return loaded;
}

/**
 * Already-loaded drops can gain new descriptive fields later (e.g. whatTheyDo).
 * Copy those onto the stored report without touching chapters or scores.
 */
async function backfill(db: Firestore, file: string) {
  const drop = JSON.parse(await fs.readFile(path.join(config.researchDir, file), 'utf8')) as ResearchDrop;
  for (const { pick } of drop.picks ?? []) {
    if (!pick.whatTheyDo) continue;
    const ref = db.doc(paths.report(pick.id));
    const snap = await ref.get();
    if (snap.exists && snap.get('whatTheyDo') !== pick.whatTheyDo) {
      await ref.update({ whatTheyDo: pick.whatTheyDo });
      console.log(`[ingest] backfilled whatTheyDo for ${pick.ticker}`);
    }
  }
}

async function appendChapter(db: Firestore, date: string, dive: ResearchDrop['deepDives'][number]) {
  await db.runTransaction(async (tx) => {
    const ref = db.doc(paths.report(dive.reportId));
    const snap = await tx.get(ref);
    if (!snap.exists) return console.warn(`[ingest] deep dive for missing report ${dive.reportId}`);
    const r = snap.data() as Report;
    const known = new Set(r.sources.map((s) => s.url));
    tx.update(ref, {
      chapters: [...r.chapters, {
        day: r.chapters.length + 1, date, title: dive.title, body: dive.body, findings: dive.findings, scoreChange: dive.scoreChange,
        addedAt: new Date().toISOString(),
        // Older drops have neither; Firestore rejects undefined fields.
        ...(dive.angle ? { angle: dive.angle } : {}),
        ...(dive.answer ? { answer: dive.answer } : {}),
        ...(Number.isInteger(dive.goal) ? { goal: dive.goal } : {}),
      }],
      fitScore: Math.min(10, Math.max(0, Math.round((r.fitScore + dive.scoreChange) * 10) / 10)),
      bull: [...r.bull, ...(dive.newBull ?? [])],
      bear: [...r.bear, ...(dive.newBear ?? [])],
      sources: [...r.sources, ...(dive.sources ?? []).filter((s) => !known.has(s.url))],
    });
  });
}
