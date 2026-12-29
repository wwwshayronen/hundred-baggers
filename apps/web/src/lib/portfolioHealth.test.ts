import { describe, expect, it } from 'vitest';
import { demoPortfolio } from '../api/demoData.ts';
import { concentration, portfolioHealth, sectorWords, splitHealth, type HealthHolding } from './portfolioHealth.ts';

const h = (slot: number, ticker: string, sector: string, note = '', fitScore: number | null = 7): HealthHolding => ({ slot, ticker, sector, note, fitScore });

describe('portfolio health', () => {
  it('keeps the meaningful words of a sector', () => {
    expect(sectorWords('Restaurant packaging (takeout containers, cups, bags) distribution and manufacturing').map((w) => w.word))
      .toEqual(['restaurant', 'packaging', 'takeout', 'containers', 'cups', 'bags']);
    expect(sectorWords('Data for ports and shipping').map((w) => w.key)).toEqual(['data', 'port', 'shipping']);
    expect(sectorWords('Logistics software')[0]).toEqual({ key: 'logistics', word: 'logistics' });
  });

  it('flags a theme shared by 3+ holdings, or by more than a third of a small 10', () => {
    const three = [h(1, 'A', 'Payments software'), h(2, 'B', 'Clinic software'), h(3, 'C', 'Security software'), h(4, 'D', 'Packaged foods'), h(5, 'E', 'Trucking'), h(6, 'F', 'Mining tools')];
    expect(concentration(three)).toEqual({ word: 'software', tickers: ['A', 'B', 'C'] });
    expect(concentration([h(1, 'A', 'Warehouse robots'), h(2, 'B', 'Warehouse software'), h(3, 'C', 'Foods')])?.tickers).toEqual(['A', 'B']);
    expect(concentration([h(1, 'A', 'Warehouse robots'), h(2, 'B', 'Warehouse software'), h(3, 'C', 'Foods'), h(4, 'D', 'Banks'), h(5, 'E', 'Toys'), h(6, 'F', 'Ships')])).toBeNull();
    expect(concentration([h(1, 'A', 'Ports'), h(2, 'B', 'Port cranes'), h(3, 'C', 'Port data')])?.word).toBe('ports');
  });

  it('says what is true of the whole group, and leaves what one stock needs to the check-up', () => {
    const rows = portfolioHealth(demoPortfolio);
    expect(rows.map((r) => r.id)).toEqual(['spread', 'weakest']);
    expect(rows[0]!.title).toBe('3 of 6 are tied to software');
    expect(rows[1]!.title).toBe('PNTR is your weakest fit (4.7)');
    expect(portfolioHealth(demoPortfolio, [6]).map((r) => r.id)).toEqual(['spread']); // said in the check-up while PNTR is in it
  });

  it('says so when everything looks good', () => {
    const all = Array.from({ length: 10 }, (_, i) => h(i + 1, `T${i}`, ['Foods', 'Banks', 'Toys', 'Ships', 'Robots', 'Clinics', 'Games', 'Power', 'Water', 'Cement'][i]!, 'my reason', 6));
    const rows = portfolioHealth(all);
    expect(rows.every((r) => r.tone === 'good')).toBe(true);
    expect(rows.map((r) => r.title)).toEqual(['Spread across different industries', 'Reasons written for all 10', 'All 10 slots filled']);
  });

  it('puts what needs you first and keeps the fine rows apart', () => {
    const { look, fine } = splitHealth(portfolioHealth([...demoPortfolio.slice(1), { ...demoPortfolio[0]!, addedAt: new Date().toISOString() }]));
    expect(look.map((r) => r.id)).toEqual(['spread', 'weakest']);
    expect(fine.map((r) => r.id)).toEqual(['story']);
    expect(splitHealth([{ tone: 'ok' as const, n: 1 }, { tone: 'bad' as const, n: 2 }]).look.map((r) => r.n)).toEqual([2, 1]);
    expect(splitHealth([])).toEqual({ look: [], fine: [] });
  });

  it('is empty for an empty portfolio and ignores missing sectors', () => {
    expect(portfolioHealth([])).toEqual([]);
    expect(portfolioHealth([h(1, 'A', ''), h(2, 'B', '')]).some((r) => r.id === 'spread')).toBe(false);
  });
});
