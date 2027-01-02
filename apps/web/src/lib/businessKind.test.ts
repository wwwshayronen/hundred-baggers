import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { businessKind } from './businessKind.ts';

const drops = new URL('../../../../research/', import.meta.url);
const real: { ticker: string; sector: string }[] = readdirSync(drops)
  .filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f))
  .flatMap((f) => (JSON.parse(readFileSync(new URL(f, drops), 'utf8')).picks as { pick: { ticker: string; sector: string } }[]).map(({ pick }) => pick));

describe('businessKind', () => {
  it('puts the companies researched so far where you would look for them', () => {
    const want: Record<string, string> = {
      ITRN: 'tech', TRAK: 'tech', CLMB: 'tech', MUM: 'tech', CER: 'tech', TXT: 'tech', IXX: 'tech',
      PDEX: 'health', IRMD: 'health',
      LWAY: 'shops', ELA: 'shops', KITS: 'shops', W7L: 'shops', VIC: 'shops', NGVC: 'shops',
      CRAWA: 'makers', KRT: 'makers', BKTI: 'makers', SMID: 'makers', JDG: 'makers', TFW: 'makers',
      OTCM: 'money', PAYS: 'money', TAM: 'money', MAB1: 'money',
      RCMT: 'services', LGCY: 'services', KEYS: 'services',
    };
    for (const [ticker, kind] of Object.entries(want)) {
      const c = real.find((r) => r.ticker === ticker);
      expect(c, ticker).toBeDefined();
      expect(businessKind(c!.sector), `${ticker}: ${c!.sector}`).toBe(kind);
    }
  });

  it('keeps every group small enough to scan', () => {
    const n = new Map<string, number>();
    for (const r of real) n.set(businessKind(r.sector), (n.get(businessKind(r.sector)) ?? 0) + 1);
    for (const [k, c] of n) expect(c / real.length, k).toBeLessThan(0.5);
  });

  it('reads the words in brackets only when the rest says nothing, and admits when it can’t tell', () => {
    expect(businessKind('Payment processing (prepaid cards and drug copay help)')).toBe('money');
    expect(businessKind('Niche maker (surgical and medical tools)')).toBe('health');
    expect(businessKind('Zeppelin rides')).toBe('other');
    expect(businessKind(undefined)).toBe('other');
  });
});
