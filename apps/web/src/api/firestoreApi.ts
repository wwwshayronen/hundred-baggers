import {
  arrayRemove, arrayUnion, collection, deleteDoc, doc, getDoc, getDocs, limit, orderBy, query,
  serverTimestamp, setDoc, writeBatch, type Firestore,
} from 'firebase/firestore';
import { PORTFOLIO_SIZE, type Holding, type Report, type ReportStatus } from '@hb/shared';
import { currentUser } from '../firebase/auth.ts';
import { getFb } from '../firebase/client.ts';
import type { Api, PortfolioItem } from './types.ts';

/*
 * Firestore layout (see firestore.rules):
 *   reports/{id}                     written by the server from Claude's daily research
 *   daily/{date}                     { pickId, deepDiveIds }
 *   deepDiveRequests/{reportId}      { ticker, requestedBy: uid[] } — read by the daily research run
 *   users/{uid}/decisions/{reportId} { status }
 *   users/{uid}/holdings/{slot}      Holding
 *   users/{uid}/pushSubs/{id}        PushSubscription
 */

type UserStatus = Exclude<ReportStatus, 'new'>;

async function ctx(): Promise<{ db: Firestore; uid: string }> {
  const fb = await getFb();
  if (!fb) throw new Error('Firebase is not configured');
  return { db: fb.db, uid: (await currentUser()).uid };
}

async function decisions(db: Firestore, uid: string): Promise<Map<string, UserStatus>> {
  const snap = await getDocs(collection(db, `users/${uid}/decisions`));
  return new Map(snap.docs.map((d) => [d.id, d.get('status') as UserStatus]));
}

const withStatus = (r: Report, s: UserStatus | undefined): Report => ({ ...r, status: s ?? 'new' });

async function getReport(db: Firestore, id: string): Promise<Report | null> {
  const snap = await getDoc(doc(db, 'reports', id));
  return snap.exists() ? (snap.data() as Report) : null;
}

const setDecision = (db: Firestore, uid: string, id: string, status: UserStatus) =>
  setDoc(doc(db, `users/${uid}/decisions/${id}`), { status, at: serverTimestamp() });

/** Users stop counting as "wants more research" once they decide. */
async function withdrawDeepDive(db: Firestore, uid: string, id: string) {
  await setDoc(doc(db, 'deepDiveRequests', id), { requestedBy: arrayRemove(uid), updatedAt: serverTimestamp() }, { merge: true }).catch(() => undefined);
}

export const firestoreApi: Api = {
  async today() {
    const { db, uid } = await ctx();
    const [dailySnap, mine, holdings] = await Promise.all([
      getDocs(query(collection(db, 'daily'), orderBy('date', 'desc'), limit(1))),
      decisions(db, uid),
      getDocs(collection(db, `users/${uid}/holdings`)),
    ]);
    const pickId = dailySnap.docs[0]?.get('pickId') as string | null | undefined;
    const pick = pickId ? await getReport(db, pickId) : null;
    const researching = [...mine].filter(([, s]) => s === 'researching').map(([id]) => id);
    const dives = (await Promise.all(researching.map((id) => getReport(db, id)))).filter((r): r is Report => !!r);
    return {
      report: pick ? withStatus(pick, mine.get(pick.id)) : null,
      deepDives: dives.map((r) => withStatus(r, 'researching')),
      portfolioCount: holdings.size,
    };
  },

  async reports() {
    const { db, uid } = await ctx();
    const [snap, mine] = await Promise.all([
      getDocs(query(collection(db, 'reports'), orderBy('createdAt', 'desc'), limit(100))),
      decisions(db, uid),
    ]);
    return snap.docs.map((d) => {
      const r = d.data() as Report;
      return { id: r.id, createdAt: r.createdAt, ticker: r.ticker, name: r.name, oneLiner: r.oneLiner, fitScore: r.fitScore, status: mine.get(r.id) ?? 'new', days: r.chapters.length };
    });
  },

  async report(id) {
    const { db, uid } = await ctx();
    const [r, d] = await Promise.all([getReport(db, id), getDoc(doc(db, `users/${uid}/decisions/${id}`))]);
    if (!r) throw new Error('Report not found');
    return withStatus(r, d.exists() ? (d.get('status') as UserStatus) : undefined);
  },

  async decide(id, d) {
    const { db, uid } = await ctx();
    const report = await getReport(db, id);
    if (!report) throw new Error('Report not found');

    if (d.action === 'keep-researching') {
      await setDecision(db, uid, id, 'researching');
      await setDoc(doc(db, 'deepDiveRequests', id), { ticker: report.ticker, requestedBy: arrayUnion(uid), updatedAt: serverTimestamp() }, { merge: true });
      return;
    }
    if (d.action === 'watchlist' || d.action === 'pass') {
      await setDecision(db, uid, id, d.action === 'pass' ? 'passed' : 'watchlist');
      await withdrawDeepDive(db, uid, id);
      return;
    }

    const holdings = (await getDocs(collection(db, `users/${uid}/holdings`))).docs.map((x) => x.data() as Holding);
    if (holdings.some((h) => h.reportId === id)) throw new Error('Already in your 10');
    const batch = writeBatch(db);
    let slot: number;
    if (d.replaceSlot) {
      const old = holdings.find((h) => h.slot === d.replaceSlot);
      if (!old) throw new Error('Nothing in that slot');
      batch.set(doc(db, `users/${uid}/decisions/${old.reportId}`), { status: 'watchlist', at: serverTimestamp() });
      slot = d.replaceSlot;
    } else {
      const used = new Set(holdings.map((h) => h.slot));
      const free = Array.from({ length: PORTFOLIO_SIZE }, (_, i) => i + 1).find((n) => !used.has(n));
      if (!free) throw new Error('Your 10 slots are full — choose one to replace');
      slot = free;
    }
    const holding: Holding = { slot, ticker: report.ticker, name: report.name, reportId: id, addedAt: new Date().toISOString(), note: d.note ?? '' };
    batch.set(doc(db, `users/${uid}/holdings/${slot}`), holding);
    batch.set(doc(db, `users/${uid}/decisions/${id}`), { status: 'added', at: serverTimestamp() });
    await batch.commit();
    await withdrawDeepDive(db, uid, id);
  },

  async portfolio() {
    const { db, uid } = await ctx();
    const holdings = (await getDocs(collection(db, `users/${uid}/holdings`))).docs.map((x) => x.data() as Holding);
    const reports = await Promise.all(holdings.map((h) => getReport(db, h.reportId)));
    return holdings
      .map((h, i): PortfolioItem => ({ ...h, fitScore: reports[i]?.fitScore ?? null, oneLiner: reports[i]?.oneLiner ?? '' }))
      .sort((a, b) => a.slot - b.slot);
  },

  async removeHolding(slot) {
    const { db, uid } = await ctx();
    const ref = doc(db, `users/${uid}/holdings/${slot}`);
    const h = (await getDoc(ref)).data() as Holding | undefined;
    await deleteDoc(ref);
    if (h) await setDecision(db, uid, h.reportId, 'watchlist');
  },

  async savePushSubscription(sub) {
    const { db, uid } = await ctx();
    // Stable id per device so re-subscribing doesn't duplicate.
    const id = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sub.endpoint ?? ''))))
      .slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('');
    await setDoc(doc(db, `users/${uid}/pushSubs/${id}`), { endpoint: sub.endpoint, keys: sub.keys, createdAt: serverTimestamp() });
  },

  async testPush() {
    const token = await (await currentUser()).getIdToken();
    const res = await fetch('/api/push/test', { method: 'POST', headers: { authorization: `Bearer ${token}` } });
    if (!res.ok) throw new Error('Test failed');
    const { sent } = (await res.json()) as { sent: number };
    if (!sent) throw new Error('No device registered — turn notifications on first');
  },
};
