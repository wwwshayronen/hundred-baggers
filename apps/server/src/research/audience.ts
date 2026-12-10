import { createHash } from 'node:crypto';
import type { Firestore } from 'firebase-admin/firestore';
import { answeredBy, goalIndex, isDigQuestion, normalizeSettings, tallyQuestions, type Chapter, type ResearchSettings } from '@hb/shared';
import { paths } from '../firebase.ts';
import { tipQueue } from './tips.ts';

/** Same filters → same group → one shared pick. */
export function groupId(settings: Partial<ResearchSettings> | undefined): string {
  const n = normalizeSettings(settings ?? {});
  return 'g_' + createHash('sha256').update(JSON.stringify(n)).digest('hex').slice(0, 10);
}

export interface Audience {
  uid: string;
  group: string;
  settings: ResearchSettings;
  /** Reports this user asked Claude to keep researching. Non-empty = no new pick for them. */
  deepDiveIds: string[];
  seenTickers: string[];
}

/** Everyone who signed in, with their filters and open "keep researching" requests. */
export async function loadAudience(db: Firestore): Promise<Audience[]> {
  const [users, requests] = await Promise.all([
    db.collection('users').get(),
    db.collection(paths.deepDiveRequests).get(),
  ]);
  const byUser = new Map<string, string[]>();
  for (const r of requests.docs) {
    for (const uid of (r.get('requestedBy') as string[] | undefined) ?? []) byUser.set(uid, [...(byUser.get(uid) ?? []), r.id]);
  }
  return users.docs.map((u) => {
    const settings = normalizeSettings((u.get('settings') as Partial<ResearchSettings> | undefined) ?? {});
    return {
      uid: u.id,
      group: groupId(settings),
      settings,
      deepDiveIds: byUser.get(u.id) ?? [],
      seenTickers: (u.get('seenTickers') as string[] | undefined) ?? [],
    };
  });
}

/** The user's question unless a deep dive added since they asked has answered it. */
function openQuestion(decision: { get(field: string): unknown } | undefined, chapters: Chapter[]) {
  const q = decision?.get('question');
  if (!isDigQuestion(q)) return undefined;
  const at = (decision?.get('at') as { toDate?: () => Date } | undefined)?.toDate?.().toISOString();
  return answeredBy(q, at, chapters) ? undefined : q;
}

/** What the daily research run needs: one job per filter group, plus deep dives. No user ids leave the server. */
export async function researchQueue(db: Firestore) {
  const audience = await loadAudience(db);
  const groups = new Map<string, { group: string; users: number; settings: ResearchSettings; exclude: Set<string> }>();
  for (const a of audience) {
    if (a.deepDiveIds.length) continue; // focused on a deep dive today
    const g = groups.get(a.group) ?? { group: a.group, users: 0, settings: a.settings, exclude: new Set<string>() };
    g.users++;
    a.seenTickers.forEach((t) => g.exclude.add(t));
    groups.set(a.group, g);
  }
  const requests = await db.collection(paths.deepDiveRequests).get();
  // What each requester asked Claude to dig into (users/{uid}/decisions/{reportId}.question) — counted, never named.
  // A question a deep dive has already answered counts as "any": the next dive takes a new angle unless asked again.
  const questions = new Map<string, ReturnType<typeof tallyQuestions>>();
  // For "goal:<n>" questions: the report's own words, so the research run knows what to check.
  const goals = new Map<string, Record<string, string>>();
  await Promise.all(requests.docs.map(async (d) => {
    const uids = (d.get('requestedBy') as string[] | undefined) ?? [];
    if (!uids.length) return;
    const refs = uids.map((uid) => db.doc(`users/${uid}/decisions/${d.id}`));
    const [snaps, report] = await Promise.all([
      db.getAll(...refs).catch(() => []),
      db.doc(paths.report(d.id)).get().catch(() => undefined),
    ]);
    const chapters = (report?.get('chapters') as Chapter[] | undefined) ?? [];
    const tally = tallyQuestions(uids.map((_, i) => openQuestion(snaps[i], chapters)));
    questions.set(d.id, tally);
    const mustGoRight = (report?.get('mustGoRight') as string[] | undefined) ?? [];
    const asked = Object.keys(tally).flatMap((k) => {
      const n = goalIndex(k);
      return n !== undefined && mustGoRight[n] ? [[k, mustGoRight[n]] as const] : [];
    });
    if (asked.length) goals.set(d.id, Object.fromEntries(asked));
  }));
  // "Heard about a stock?" requests waiting for an answer — per company, counted, never named.
  const tips = await tipQueue(db).catch((err) => (console.error('[queue] tips', err), []));
  return {
    groups: [...groups.values()]
      .sort((a, b) => b.users - a.users)
      .map((g) => ({ group: g.group, users: g.users, settings: g.settings, exclude: [...g.exclude].sort() })),
    deepDives: requests.docs
      .map((d) => ({
        reportId: d.id, ticker: d.get('ticker') as string, requests: ((d.get('requestedBy') as string[]) ?? []).length,
        /** e.g. { moat: 2, any: 1 } — answer the most-asked angle ("any" = Claude chooses). */
        questions: questions.get(d.id) ?? {},
        /** Only when someone asked "is it on track?": e.g. { "goal:1": "Fuel cards reach 20% of sales by 2030" }. */
        ...(goals.has(d.id) ? { goals: goals.get(d.id) } : {}),
      }))
      .filter((d) => d.requests > 0)
      .sort((a, b) => b.requests - a.requests),
    tips,
  };
}
