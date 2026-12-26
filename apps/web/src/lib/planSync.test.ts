import { beforeEach, describe, expect, it } from 'vitest';
import { makePlan, type MoneyPlan } from './moneyPlan.ts';
import { startPlanSync, type PlanStore } from './planSync.ts';

const mem = new Map<string, string>();
(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, v),
  removeItem: (k: string) => void mem.delete(k),
};

const tick = async (n = 4) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };
const plan = (total: number, at: string): MoneyPlan => makePlan({ ready: { cushion: 'yes' }, total, monthly: 0, rules: [] }, new Date(at));

function device(start: MoneyPlan | null = null) {
  const ls = new Set<() => void>();
  const d = { plan: start, writes: 0 };
  const store: PlanStore = {
    read: () => d.plan,
    write: (p) => { d.plan = p; d.writes++; ls.forEach((l) => l()); },
    clear: () => { d.plan = null; ls.forEach((l) => l()); },
    onChange: (l) => (ls.add(l), () => void ls.delete(l)),
  };
  return { d, store };
}

function account(start: MoneyPlan | null = null, { fail = false } = {}) {
  const a = { plan: start as unknown, saves: 0, fail };
  return {
    a,
    api: {
      moneyPlan: async () => { if (a.fail) throw new Error('offline'); return a.plan ? JSON.parse(JSON.stringify(a.plan)) : null; },
      saveMoneyPlan: async (p: MoneyPlan) => { if (a.fail) throw new Error('offline'); a.saves++; a.plan = JSON.parse(JSON.stringify(p)); },
    },
  };
}

describe('money plan sync with the account', () => {
  beforeEach(() => mem.clear());

  it('a plan made on this device goes up to the account', async () => {
    const { store } = device(plan(5000, '2026-12-01T00:00:00Z'));
    const { a, api } = account();
    const stop = startPlanSync(api, 'u1', store);
    await tick();
    expect((a.plan as MoneyPlan).total).toBe(5000);
    stop();
  });

  it('the account’s newer plan comes down to this device', async () => {
    const { d, store } = device(plan(5000, '2026-12-01T00:00:00Z'));
    const { a, api } = account(plan(9000, '2026-12-05T00:00:00Z'));
    const stop = startPlanSync(api, 'u1', store);
    await tick();
    expect(d.plan?.total).toBe(9000);
    expect(a.saves).toBe(0);
    stop();
  });

  it('a change made later is saved; an older account copy never overwrites it', async () => {
    const { d, store } = device();
    const { a, api } = account(plan(5000, '2026-12-01T00:00:00Z'));
    const stop = startPlanSync(api, 'u1', store);
    await tick();
    expect(d.plan?.total).toBe(5000);
    store.write(plan(7000, '2026-12-09T00:00:00Z'));
    await tick();
    expect((a.plan as MoneyPlan).total).toBe(7000);
    expect(d.plan?.total).toBe(7000);
    stop();
  });

  it('a different account on the same device starts from its own plan — or none', async () => {
    mem.set('hb.plan.owner', JSON.stringify('u1'));
    const { d, store } = device(plan(5000, '2026-12-08T00:00:00Z'));
    const { a, api } = account();
    const stop = startPlanSync(api, 'u2', store);
    await tick();
    expect(d.plan).toBeNull();
    expect(a.plan).toBeNull();
    stop();
  });

  it('offline: the device copy keeps working and nothing is lost', async () => {
    const { d, store } = device(plan(5000, '2026-12-01T00:00:00Z'));
    const { a, api } = account(null, { fail: true });
    const stop = startPlanSync(api, 'u1', store);
    await tick();
    expect(d.plan?.total).toBe(5000);
    a.fail = false;
    store.write(plan(6000, '2026-12-02T00:00:00Z'));
    await tick();
    expect((a.plan as MoneyPlan).total).toBe(6000);
    stop();
  });

  it('ignores a broken plan in the account', async () => {
    const { d, store } = device(plan(5000, '2026-12-01T00:00:00Z'));
    const { a, api } = account();
    a.plan = { v: 1, total: 'lots' };
    const stop = startPlanSync(api, 'u1', store);
    await tick();
    expect(d.plan?.total).toBe(5000);
    expect((a.plan as MoneyPlan).total).toBe(5000);
    stop();
  });
});
