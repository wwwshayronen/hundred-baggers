import {
  arrayRemove, arrayUnion, collection, deleteDoc, deleteField, doc, getDoc, getDocs, limit, orderBy, query,
  serverTimestamp, setDoc, writeBatch, type DocumentSnapshot, type Firestore,
} from 'firebase/firestore';
import { DEFAULT_RESEARCH_SETTINGS, usesDefaultFilters, PORTFOLIO_SIZE, morningChoiceOf, type MorningChoice, isDigQuestion, normalizeSettings, tipKey, type TipAnswer, type TipRequest, type DigQuestion, type Holding, type Report, type ReportStatus, type ResearchSettings, type SoldRecord } from '@hb/shared';
import { currentUser } from '../firebase/auth.ts';
import { getFb } from '../firebase/client.ts';
import type { CourseProgress } from '../lib/course.ts';
import { withBefore } from '../lib/preBuy.ts';
import { addKept, readEarlier, readSold, soldRecord, type SellReason } from '../lib/sellCheck.ts';
import { SWAP_MOVED, swapNote } from '../lib/swap.ts';
import { cleanLookBack, mergeLookBack } from '../lib/lookBack.ts';
import { traitFacts } from '../lib/findTraits.ts';
import { knownList, NotFoundError, OFFLINE_SAVE, OfflineError } from '../lib/loadError.ts';
import { localDay, picksForYou, type SharedDay } from '../lib/yourPicks.ts';
import type { Api, PortfolioItem } from './types.ts';

/*
 * Firestore layout (see firestore.rules):
 *   reports/{id}                     written by the server from Claude's daily research
 *   users/{uid}                      { settings, seenTickers, morning } — settings decide which pick you get;
 *                                    morning = what the 9:00 note tells you about (MorningChoice)
 *   users/{uid}/daily/{date}         { pickId, deepDiveIds } — your own day, written by the server
 *   deepDiveRequests/{reportId}      { ticker, requestedBy: uid[] } — read by the daily research run
 *   users/{uid}/decisions/{reportId} { status, at, note?, sold?, earlier?, question? } — note: your reason for watching / passing;
 *                                    question: while researching, what you asked Claude to dig into — an angle, or 'goal:<n>' for "is must-go-right item n still on track?" (read by the server);
 *                                    sold: SoldRecord once you sold or swapped it out of your 10 (takes the holding's history along);
 *                                    earlier: SoldRecord[] — sales from before you bought it back (`sold` moves here when you do)
 *   users/{uid}/holdings/{slot}      Holding (before: your "Before you add" answers)
 *   users/{uid}/pushSubs/{id}        PushSubscription
 *   users/{uid}/learn/course         { lessons: { [lessonId]: { doneAt, firstTry } }, updatedAt } — course progress
 *   users/{uid}/learn/practice       { progress: PracticeProgress, updatedAt } — practice rounds, skills, last pick practised
 *   users/{uid}/learn/words          { progress: WordsProgress, updatedAt } — money words you looked up / know, the hint
 *   users/{uid}/plan/current         { plan: MoneyPlan, updatedAt } — "Your money plan" (readiness answers, amount, rules)
 *   users/{uid}/tips/{key}           { key, query, source?, hooks, askedAt, answer?, answeredAt? } — "Heard about a stock?":
 *                                    a company you asked Claude to look into; the queue counts them (no user ids), the
 *                                    server writes `answer` after the daily run (see packages/shared/src/tips.ts);
 *                                    the app adds `seenAt` the first time the answer is opened
 *   users/{uid}/learn/lookback       { log: LookBackLog, updatedAt } — "Look back on your calls": the latest look-back
 *                                    at each stock (verdict, optional lesson, which call it was about)
 *   users/{uid}/find/lookFor         { traits: TraitId[], savedAt } — "What you look for" on Find; reports and Today's
 *                                    pick say how each company matches (newest savedAt wins across devices)
 *   users/{uid}/talks/{reportId}     { ticker, askedAt?, talks: { [talkId]: Talk } } — "Talk it over": you sent it to someone
 *                                    (askedAt, until you note an answer) and what they said
 */

type UserStatus = Exclude<ReportStatus, 'new'>;

async function ctx(): Promise<{ db: Firestore; uid: string }> {
  const fb = await getFb();
  if (!fb) throw new Error('Firebase is not configured');
  return { db: fb.db, uid: (await currentUser()).uid };
}

interface Mine { status: UserStatus; note?: string; at?: string; sold?: SoldRecord; earlier?: SoldRecord[]; question?: DigQuestion }

function readDecision(d: DocumentSnapshot): Mine | undefined {
  if (!d.exists()) return undefined;
  const at = d.get('at') as { toDate?: () => Date } | undefined;
  const note = d.get('note');
  return {
    status: d.get('status') as UserStatus, note: typeof note === 'string' && note ? note : undefined, at: at?.toDate?.().toISOString(),
    sold: readSold(d.get('sold')),
    earlier: readEarlier(d.get('earlier')),
    question: isDigQuestion(d.get('question')) ? (d.get('question') as DigQuestion) : undefined,
  };
}

async function decisions(db: Firestore, uid: string): Promise<Map<string, Mine>> {
  const snap = await getDocs(collection(db, `users/${uid}/decisions`));
  return new Map(snap.docs.map((d) => [d.id, readDecision(d)!]));
}

const withStatus = (r: Report, m: Mine | undefined): Report => ({ ...r, status: m?.status ?? 'new', decisionNote: m?.note, decidedAt: m?.at, sold: m?.sold, earlier: m?.earlier,
  question: m?.status === 'researching' ? m.question : undefined });

async function getReport(db: Firestore, id: string): Promise<Report | null> {
  const snap = await getDoc(doc(db, 'reports', id));
  return snap.exists() ? (snap.data() as Report) : null;
}

/** For lists that stay useful without one report's details (offline, a report you never opened isn't on the phone). */
const reportIfReachable = (db: Firestore, id: string) => getReport(db, id).catch(() => null);

/**
 * Your call on a stock. A "sold" record survives later soft calls (watchlist ↔ pass). Buying it again starts clean:
 * `decide` moves the sale to `earlier` in the same write.
 * A deep-dive question lives only while you're researching it.
 */
const decisionData = (status: UserStatus, note?: string, sold?: SoldRecord, question?: DigQuestion) => ({
  status, at: serverTimestamp(),
  note: note?.trim() ? note.trim().slice(0, 300) : deleteField(),
  question: status === 'researching' && question ? question : deleteField(),
  ...(sold ? { sold } : status === 'added' ? { sold: deleteField() } : {}),
});
const setDecision = (db: Firestore, uid: string, id: string, status: UserStatus, note?: string, sold?: SoldRecord, question?: DigQuestion) =>
  setDoc(doc(db, `users/${uid}/decisions/${id}`), decisionData(status, note, sold, question), { merge: true });

/** The picks made for you, or null when that can't be told right now (then every pick counts as yours, none is hidden). */
async function yourPickIds(db: Firestore, uid: string): Promise<Set<string> | null> {
  try {
    const [own, shared, me, user] = await Promise.all([
      getDocs(query(collection(db, `users/${uid}/daily`), orderBy('date', 'desc'), limit(100))),
      getDocs(query(collection(db, 'daily'), orderBy('date', 'desc'), limit(100))),
      getDoc(doc(db, 'users', uid)),
      currentUser(),
    ]);
    // An old copy on the phone may miss days: don't call a pick someone else's because of that.
    if (own.metadata.fromCache || shared.metadata.fromCache || me.metadata.fromCache) return null;
    return picksForYou({
      own: own.docs.map((d) => d.get('pickId') as string | null | undefined),
      shared: shared.docs.map((d): SharedDay => ({ date: d.id, picks: (d.get('picks') as SharedDay['picks'] | undefined) ?? [] })),
      defaultFilters: usesDefaultFilters(me.get('settings') as Partial<ResearchSettings> | undefined),
      joined: localDay(user.metadata.creationTime),
    });
  } catch {
    return null;
  }
}

/** Users stop counting as "wants more research" once they decide. */
async function withdrawDeepDive(db: Firestore, uid: string, id: string) {
  await setDoc(doc(db, 'deepDiveRequests', id), { requestedBy: arrayRemove(uid), updatedAt: serverTimestamp() }, { merge: true }).catch(() => undefined);
}

export const firestoreApi: Api = {
  async today() {
    const { db, uid } = await ctx();
    const [dailySnap, mine, holdings] = await Promise.all([
      getDocs(query(collection(db, `users/${uid}/daily`), orderBy('date', 'desc'), limit(1))),
      decisions(db, uid),
      getDocs(collection(db, `users/${uid}/holdings`)),
    ]);
    const day = dailySnap.docs[0];
    let pickId = day?.get('pickId') as string | null | undefined;
    let date = (day?.id ?? null) as string | null;
    const diveIds = (day?.get('deepDiveIds') as string[] | undefined) ?? [];
    // Brand-new users have no personal feed until the next morning: show the latest shared pick.
    if (dailySnap.empty) {
      const global = await getDocs(query(collection(db, 'daily'), orderBy('date', 'desc'), limit(7)));
      type Picks = { reportId: string; groups: string[] }[];
      // A day can hold only deep dives for other people: go back to the last one with a pick.
      const latest = knownList(global).find((d) => (d.get('picks') as Picks | undefined)?.length);
      const picks = (latest?.get('picks') as Picks | undefined) ?? [];
      date = latest?.id ?? null;
      pickId = (picks.find((p) => p.groups.includes('default')) ?? picks[0])?.reportId;
    }
    const pick = pickId ? await getReport(db, pickId) : null;
    // Every stock you're still researching, and the day's new dives even once you've decided on them.
    const researching = [...mine].filter(([, m]) => m.status === 'researching').map(([id]) => id);
    const dives = (await Promise.all([...new Set([...diveIds, ...researching])].map((id) => reportIfReachable(db, id)))).filter((r): r is Report => !!r);
    return {
      report: pick ? withStatus(pick, mine.get(pick.id)) : null,
      deepDives: dives.map((r) => withStatus(r, mine.get(r.id))),
      portfolioCount: holdings.size,
      date,
      diveIds,
    };
  },

  async reports() {
    const { db, uid } = await ctx();
    const [snap, mine, forYou] = await Promise.all([
      getDocs(query(collection(db, 'reports'), orderBy('createdAt', 'desc'), limit(100))),
      decisions(db, uid),
      yourPickIds(db, uid),
    ]);
    return knownList(snap).map((d) => {
      const r = d.data() as Report;
      return { id: r.id, createdAt: r.createdAt, ticker: r.ticker, name: r.name, oneLiner: r.oneLiner, fitScore: r.fitScore, status: mine.get(r.id)?.status ?? 'new', decisionNote: mine.get(r.id)?.note, decidedAt: mine.get(r.id)?.at, sold: mine.get(r.id)?.sold, earlier: mine.get(r.id)?.earlier, days: r.chapters.length, yours: !forYou || forYou.has(r.id) || mine.has(r.id), facts: traitFacts(r), twinEngines: r.twinEngines };
    });
  },

  async report(id) {
    const { db, uid } = await ctx();
    const [r, d] = await Promise.all([getReport(db, id), getDoc(doc(db, `users/${uid}/decisions/${id}`))]);
    if (!r) throw new NotFoundError('We can’t find that research');
    return withStatus(r, readDecision(d));
  },

  async decide(id, d) {
    const { db, uid } = await ctx();
    const report = await getReport(db, id);
    if (!report) throw new NotFoundError('We can’t find that research');

    if (d.action === 'keep-researching') {
      await setDecision(db, uid, id, 'researching', undefined, undefined, isDigQuestion(d.question) ? d.question : undefined);
      await setDoc(doc(db, 'deepDiveRequests', id), { ticker: report.ticker, requestedBy: arrayUnion(uid), updatedAt: serverTimestamp() }, { merge: true });
      return;
    }
    if (d.action === 'watchlist' || d.action === 'pass') {
      await setDecision(db, uid, id, d.action === 'pass' ? 'passed' : 'watchlist', d.note);
      await withdrawDeepDive(db, uid, id);
      return;
    }

    const call = doc(db, `users/${uid}/decisions/${id}`);
    const [held, before] = await Promise.all([getDocs(collection(db, `users/${uid}/holdings`)), getDoc(call)]);
    // Choosing a slot from an old copy could overwrite a stock added on another device; an old call could miss a sale.
    if (held.metadata.fromCache || before.metadata.fromCache) throw new OfflineError(OFFLINE_SAVE);
    const holdings = held.docs.map((x) => x.data() as Holding);
    if (holdings.some((h) => h.reportId === id)) throw new Error('Already in your 10');
    const batch = writeBatch(db);
    let slot: number;
    if (d.replace) {
      const { slot: from, reportId, reason } = d.replace;
      const old = holdings.find((h) => h.slot === from);
      // The slot was changed on another device since you picked it: never swap out a stock you didn't choose.
      if (old?.reportId !== reportId) throw new Error(SWAP_MOVED);
      // The slot is overwritten below, so the old stock's story moves to its own record in the same step.
      const why = swapNote(report.ticker, reason ?? null);
      batch.set(doc(db, `users/${uid}/decisions/${old.reportId}`),
        decisionData('watchlist', why, soldRecord(reason ?? 'better-idea', old, { why, swappedFor: report.ticker }) ?? undefined), { merge: true });
      slot = from;
    } else {
      const used = new Set(holdings.map((h) => h.slot));
      const free = Array.from({ length: PORTFOLIO_SIZE }, (_, i) => i + 1).find((n) => !used.has(n));
      if (!free) throw new Error('Your 10 slots are full — choose one to replace');
      slot = free;
    }
    const holding: Holding = { slot, ticker: report.ticker, name: report.name, reportId: id, addedAt: new Date().toISOString(), note: d.note ?? '', ...withBefore(d.before) };
    batch.set(doc(db, `users/${uid}/holdings/${slot}`), holding);
    // Buying back a stock you sold: that sale (as stored) joins the earlier ones, so its file keeps both times.
    const sale: unknown = before.get('sold');
    batch.set(call, { ...decisionData('added'), ...(readSold(sale) ? { earlier: arrayUnion(sale) } : {}) }, { merge: true });
    await batch.commit();
    await withdrawDeepDive(db, uid, id);
  },

  async portfolio() {
    const { db, uid } = await ctx();
    const holdings = knownList(await getDocs(collection(db, `users/${uid}/holdings`))).map((x) => x.data() as Holding);
    const reports = await Promise.all(holdings.map((h) => reportIfReachable(db, h.reportId)));
    return holdings
      .map((h, i): PortfolioItem => ({ ...h, fitScore: reports[i]?.fitScore ?? null, oneLiner: reports[i]?.oneLiner ?? '', sector: reports[i]?.sector ?? '', twinEngines: reports[i]?.twinEngines ?? null }))
      .sort((a, b) => a.slot - b.slot);
  },

  async removeHolding(slot, opts) {
    const { db, uid } = await ctx();
    const ref = doc(db, `users/${uid}/holdings/${slot}`);
    const h = (await getDoc(ref)).data() as Holding | undefined;
    if (!h) return;
    const sold = opts?.reason ? soldRecord(opts.reason as SellReason, h, { why: opts.note }) ?? undefined : undefined;
    // Both or neither: an emptied slot whose history didn't save would lose it for good.
    const batch = writeBatch(db);
    batch.delete(ref);
    batch.set(doc(db, `users/${uid}/decisions/${h.reportId}`), decisionData('watchlist', opts?.note, sold), { merge: true });
    await batch.commit();
  },

  async recordKept(slot, reason, opts) {
    const { db, uid } = await ctx();
    const ref = doc(db, `users/${uid}/holdings/${slot}`);
    const h = (await getDoc(ref)).data() as Holding | undefined;
    if (!h) throw new Error('That slot is empty now');
    await setDoc(ref, { kept: addKept(h.kept, { at: new Date().toISOString(), reason, ...(opts?.part ? { part: true } : {}) }) }, { merge: true });
  },

  async updateHoldingNote(slot, note) {
    const { db, uid } = await ctx();
    await setDoc(doc(db, `users/${uid}/holdings/${slot}`), { note: note.trim().slice(0, 2000) }, { merge: true });
  },

  async saveStoryCheck(slot, c) {
    const { db, uid } = await ctx();
    const clean = (xs: string[]) => xs.slice(0, 20).map((a) => (a === 'good' || a === 'bad' ? a : 'unsure'));
    await setDoc(doc(db, `users/${uid}/holdings/${slot}`), { storyCheck: { at: c.at, keep: clean(c.keep), rethink: clean(c.rethink) } }, { merge: true });
  },

  async settings() {
    const { db, uid } = await ctx();
    const snap = await getDoc(doc(db, 'users', uid));
    return normalizeSettings((snap.get('settings') as Partial<ResearchSettings> | undefined) ?? DEFAULT_RESEARCH_SETTINGS);
  },

  async saveSettings(settings) {
    const { db, uid } = await ctx();
    await setDoc(doc(db, 'users', uid), { settings: normalizeSettings(settings), updatedAt: serverTimestamp() }, { merge: true });
  },

  async morningChoice() {
    const { db, uid } = await ctx();
    return morningChoiceOf((await getDoc(doc(db, 'users', uid))).get('morning'));
  },

  async saveMorningChoice(choice: MorningChoice) {
    const { db, uid } = await ctx();
    await setDoc(doc(db, 'users', uid), { morning: morningChoiceOf(choice), updatedAt: serverTimestamp() }, { merge: true });
  },

  async savePushSubscription(sub) {
    const { db, uid } = await ctx();
    const id = await deviceId(sub.endpoint ?? '');
    await setDoc(doc(db, `users/${uid}/pushSubs/${id}`), { endpoint: sub.endpoint, keys: sub.keys, createdAt: serverTimestamp() });
  },

  async removePushSubscription(endpoint) {
    const { db, uid } = await ctx();
    await deleteDoc(doc(db, `users/${uid}/pushSubs/${await deviceId(endpoint)}`));
  },

  async testPush() {
    const token = await (await currentUser()).getIdToken();
    const res = await fetch('/api/push/test', { method: 'POST', headers: { authorization: `Bearer ${token}` } });
    if (!res.ok) throw new Error('Test failed');
    const { sent } = (await res.json()) as { sent: number };
    if (!sent) throw new Error('No device registered — turn notifications on first');
  },

  async courseProgress() {
    const { db, uid } = await ctx();
    const snap = await getDoc(doc(db, `users/${uid}/learn/course`));
    return (snap.get('lessons') as CourseProgress | undefined) ?? {};
  },

  async saveCourseProgress(lessons) {
    const { db, uid } = await ctx();
    // merge: lessons saved from another device in the meantime are kept, never wiped.
    await setDoc(doc(db, `users/${uid}/learn/course`), { lessons, updatedAt: serverTimestamp() }, { merge: true });
  },

  async moneyPlan() {
    const { db, uid } = await ctx();
    const snap = await getDoc(doc(db, `users/${uid}/plan/current`));
    return snap.exists() ? (snap.get('plan') as unknown) ?? null : null;
  },

  async saveMoneyPlan(plan) {
    const { db, uid } = await ctx();
    // Plain JSON: drop undefined fields Firestore would reject.
    await setDoc(doc(db, `users/${uid}/plan/current`), { plan: JSON.parse(JSON.stringify(plan)), updatedAt: serverTimestamp() });
  },

  async practiceProgress() {
    const { db, uid } = await ctx();
    const snap = await getDoc(doc(db, `users/${uid}/learn/practice`));
    return snap.exists() ? (snap.get('progress') as unknown) ?? null : null;
  },

  async savePracticeProgress(progress) {
    const { db, uid } = await ctx();
    await setDoc(doc(db, `users/${uid}/learn/practice`), { progress: JSON.parse(JSON.stringify(progress)), updatedAt: serverTimestamp() });
  },

  async wordsProgress() {
    const { db, uid } = await ctx();
    const snap = await getDoc(doc(db, `users/${uid}/learn/words`));
    return snap.exists() ? (snap.get('progress') as unknown) ?? null : null;
  },

  async saveWordsProgress(progress) {
    const { db, uid } = await ctx();
    await setDoc(doc(db, `users/${uid}/learn/words`), { progress: JSON.parse(JSON.stringify(progress)), updatedAt: serverTimestamp() });
  },

  async lookFor() {
    const { db, uid } = await ctx();
    const snap = await getDoc(doc(db, `users/${uid}/find/lookFor`));
    return snap.exists() ? { traits: snap.get('traits') as unknown, savedAt: snap.get('savedAt') as unknown } : null;
  },

  async saveLookFor(v) {
    const { db, uid } = await ctx();
    await setDoc(doc(db, `users/${uid}/find/lookFor`), { traits: [...v.traits], savedAt: v.savedAt, updatedAt: serverTimestamp() });
  },

  async talks() {
    const { db, uid } = await ctx();
    const snap = await getDocs(collection(db, `users/${uid}/talks`));
    return Object.fromEntries(snap.docs.map((d) => [d.id, d.data()]));
  },

  async setTalkAsked(reportId, ticker, at) {
    const { db, uid } = await ctx();
    await setDoc(doc(db, `users/${uid}/talks/${reportId}`), { ticker, askedAt: at ?? deleteField() }, { merge: true });
  },

  async saveTalk(reportId, ticker, talk) {
    const { db, uid } = await ctx();
    // merge: each answer is its own field, so one noted on another device is never overwritten.
    await setDoc(doc(db, `users/${uid}/talks/${reportId}`), { ticker, askedAt: deleteField(), talks: { [talk.id]: { ...talk } } }, { merge: true });
  },

  async removeTalk(reportId, talkId) {
    const { db, uid } = await ctx();
    await setDoc(doc(db, `users/${uid}/talks/${reportId}`), { talks: { [talkId]: deleteField() } }, { merge: true });
  },

  async tips() {
    const { db, uid } = await ctx();
    const snap = await getDocs(query(collection(db, `users/${uid}/tips`), orderBy('askedAt', 'desc'), limit(50)));
    return knownList(snap).map(readTip);
  },

  async askTip({ query: text, source, hooks }) {
    const { db, uid } = await ctx();
    const key = tipKey(text);
    if (!key) throw new Error('Type a company name or ticker');
    const ref = doc(db, `users/${uid}/tips/${key}`);
    // Whole document: without `answer` the next run looks at it fresh. The answer you had is kept as `previous`.
    const before = await getDoc(ref);
    const previous = before.get('answer') ?? before.get('previous');
    await setDoc(ref, {
      key, query: text.trim().slice(0, 40), hooks: hooks ?? [], askedAt: serverTimestamp(), ...(source ? { source } : {}), ...(previous ? { previous } : {}),
    });
  },

  async markTipSeen(key) {
    const { db, uid } = await ctx();
    const ref = doc(db, `users/${uid}/tips/${key}`);
    // Only an answered request, only once — and never create a request by marking it.
    const snap = await getDoc(ref);
    if (!snap.exists() || !snap.get('answer') || snap.get('seenAt')) return;
    await setDoc(ref, { seenAt: serverTimestamp() }, { merge: true });
  },

  async lookBack() {
    const { db, uid } = await ctx();
    const snap = await getDoc(doc(db, `users/${uid}/learn/lookback`));
    return snap.exists() ? (snap.get('log') as unknown) ?? null : null;
  },

  async saveLookBack(log) {
    const { db, uid } = await ctx();
    const ref = doc(db, `users/${uid}/learn/lookback`);
    // Read first, so a look-back made on another device in the meantime is kept.
    const merged = mergeLookBack(cleanLookBack((await getDoc(ref)).get('log')), cleanLookBack(log));
    await setDoc(ref, { log: JSON.parse(JSON.stringify(merged)), updatedAt: serverTimestamp() });
  },
};

const isoOf = (v: unknown) => (v as { toDate?: () => Date } | undefined)?.toDate?.().toISOString();

function readTip(d: DocumentSnapshot): TipRequest {
  const answer = d.get('answer') as TipAnswer | undefined;
  const previous = d.get('previous') as TipAnswer | undefined;
  return {
    key: d.id,
    query: (d.get('query') as string | undefined) ?? d.id,
    source: d.get('source') as TipRequest['source'],
    hooks: (d.get('hooks') as string[] | undefined) ?? [],
    // A request saved a moment ago has no server time yet.
    askedAt: isoOf(d.get('askedAt')) ?? new Date().toISOString(),
    ...(answer?.verdict ? { answer, answeredAt: isoOf(d.get('answeredAt')), seenAt: isoOf(d.get('seenAt')) } : {}),
    ...(previous?.verdict ? { previous } : {}),
  };
}

/** Stable id per device (from its push endpoint) so re-subscribing doesn't duplicate. */
async function deviceId(endpoint: string) {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(endpoint))))
    .slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Makes sure the server sees this user (and their default filters) from the first sign-in. */
export async function ensureUserDoc(uid: string) {
  const fb = await getFb();
  if (!fb) return;
  const ref = doc(fb.db, 'users', uid);
  const snap = await getDoc(ref);
  if (!snap.exists() || !snap.get('settings')) {
    await setDoc(ref, { settings: DEFAULT_RESEARCH_SETTINGS, createdAt: serverTimestamp() }, { merge: true });
  }
}
