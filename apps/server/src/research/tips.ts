import { FieldValue, type Firestore, type QueryDocumentSnapshot } from 'firebase-admin/firestore';
import { queueTips, tipAnswerFresh, type QueuedTip, type TipAnswer, type TipRequest } from '@hb/shared';
import type { ResearchDrop } from '@hb/shared/research';
import { paths } from '../firebase.ts';

const iso = (v: unknown): string | undefined => {
  if (typeof v === 'string') return v;
  const d = (v as { toDate?: () => Date } | undefined)?.toDate?.();
  return d ? d.toISOString() : undefined;
};

/** Only users/{uid}/tips/{key} — never another collection that happens to be called "tips". */
const isUserTip = (d: QueryDocumentSnapshot) => d.ref.parent.parent?.parent.id === 'users';

function readRequest(d: QueryDocumentSnapshot): Pick<TipRequest, 'key' | 'query' | 'source' | 'askedAt' | 'answer'> {
  return {
    key: d.id,
    query: (d.get('query') as string | undefined) ?? d.id,
    source: d.get('source') as TipRequest['source'],
    askedAt: iso(d.get('askedAt')) ?? new Date(0).toISOString(),
    answer: d.get('answer') as TipAnswer | undefined,
  };
}

async function storedAnswers(db: Firestore): Promise<Map<string, TipAnswer>> {
  const snap = await db.collection(paths.tipAnswers).get();
  return new Map(snap.docs.map((d) => [d.id, d.data() as TipAnswer]));
}

/** The queue's `tips[]`: waiting requests, counted per company key. No user ids. */
export async function tipQueue(db: Firestore): Promise<QueuedTip[]> {
  const [stored, tips] = await Promise.all([storedAnswers(db), db.collectionGroup(paths.tips).get()]);
  return queueTips(tips.docs.filter(isUserTip).map(readRequest), stored);
}

/** Keep a drop's tip answers (one doc per key) so they can be sent to everyone who asked — now and for 30 days. */
export async function storeTipAnswers(db: Firestore, drop: ResearchDrop) {
  if (!drop.tipAnswers?.length) return;
  const batch = db.batch();
  for (const t of drop.tipAnswers) {
    const answer: TipAnswer = JSON.parse(JSON.stringify({
      verdict: t.verdict, answer: t.answer, ticker: t.ticker, name: t.name, reportId: t.reportId,
      reasons: t.reasons, sources: t.sources, date: drop.date,
    }));
    for (const key of t.keys) batch.set(db.doc(`${paths.tipAnswers}/${key}`), answer);
  }
  await batch.commit();
}

/**
 * Copies stored answers onto every waiting request with that key (users/{uid}/tips/{key}.answer).
 * Runs on every boot, so someone who asks about a company answered in the last 30 days gets that answer
 * with the next deploy instead of waiting for new research. Returns how many requests got an answer.
 */
export async function answerTips(db: Firestore): Promise<number> {
  const [stored, tips] = await Promise.all([storedAnswers(db), db.collectionGroup(paths.tips).get()]);
  const due = tips.docs.filter((d) => isUserTip(d) && !d.get('answer') && tipAnswerFresh(stored.get(d.id)));
  for (let i = 0; i < due.length; i += 400) {
    const batch = db.batch();
    for (const d of due.slice(i, i + 400)) batch.set(d.ref, { answer: stored.get(d.id), answeredAt: FieldValue.serverTimestamp() }, { merge: true });
    await batch.commit();
  }
  if (due.length) console.log(`[tips] answered ${due.length} tip request(s)`);
  return due.length;
}
