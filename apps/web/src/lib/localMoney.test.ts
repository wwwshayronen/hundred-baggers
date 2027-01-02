import { readFileSync, readdirSync } from 'node:fs';
import type { Report } from '@hb/shared';
import { describe, expect, it } from 'vitest';
import { demoKora, demoReport } from '../api/demoData.ts';
import { formatLocal, localMoney, localValue, moneyLine, yardstick, type LocalMoney } from './localMoney.ts';

const drops = new URL('../../../../research/', import.meta.url);
const real = readdirSync(drops)
  .filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f))
  .flatMap((f) => (JSON.parse(readFileSync(new URL(f, drops), 'utf8')).picks as { pick: Report }[]).map((p) => p.pick));
const pick = (ticker: string) => real.find((r) => r.ticker === ticker)!;
const metric = (r: Report, key: string) => r.sections.flatMap((s) => s.metrics).find((m) => m.key === key)!;
const report = (...explains: string[]) => ({ sections: [{ ...demoReport.sections[0]!, verdict: '', metrics: explains.map((explain) => ({ ...metric(demoReport, 'marketCap'), explain })) }] });

const pounds: LocalMoney = { symbol: '£', name: 'British pounds', after: false, rate: 1.278 };
const zloty: LocalMoney = { symbol: 'zł', name: 'Polish złoty', after: true, rate: 0.241 };

describe('localMoney', () => {
  it('finds the currency and the stated rate on the real research', () => {
    const found = Object.fromEntries(real.flatMap((r) => { const m = localMoney(r); return m ? [[r.ticker, [m.symbol, m.rate]]] : []; }));
    expect(found).toMatchObject({
      KITS: ['C$', 0.7], MUM: ['€', 1.078], CER: ['£', 1.274], W7L: ['£', 1.274], JDG: ['£', 1.278], TAM: ['£', 1.275],
      VIC: ['£', 1.278], TFW: ['£', 1.278], MAB1: ['£', 1.278], TXT: ['zł', 0.241], IXX: ['€', 1.064], KEYS: ['£', 1.3], MEDI: ['NOK', 0.1006], FNX: ['£', 1.276],
    });
    // CLMB is American and only mentions two euro amounts.
    for (const t of ['CLMB', 'IRMD', 'CRAWA']) expect(localMoney(pick(t)), t).toBeNull();
  });

  it('gives the amount the sentence below it gives', () => {
    expect(localValue(metric(pick('MAB1'), 'freeCashFlow'), localMoney(pick('MAB1')))).toBe('£27.8M');
    expect(localValue(metric(pick('MAB1'), 'netCash'), localMoney(pick('MAB1')))).toBe('−£15.1M');
    // $308.9M ÷ 1.30 is £238M, but Claude wrote "about £240M": two different figures would look like a mistake.
    expect(localValue(metric(pick('KEYS'), 'marketCap'), localMoney(pick('KEYS')))).toBe('£240M');
    expect(localValue(metric(pick('TXT'), 'marketCap'), localMoney(pick('TXT')))).toBe('1.09B zł');
    expect(localValue(metric(pick('KITS'), 'freeCashFlow'), localMoney(pick('KITS')))).toBe('C$11.2M');
  });

  it('only converts dollar amounts, and only with a stated rate', () => {
    expect(localValue(metric(pick('KEYS'), 'roic'), localMoney(pick('KEYS')))).toBeNull();
    expect(localValue({ unit: 'usd', value: null, explain: '' }, pounds)).toBeNull();
    const noRate = localMoney(report('£3M of cash', '£4M of debt', '£5M of sales'));
    expect(noRate).toMatchObject({ symbol: '£', rate: null });
    expect(localValue({ unit: 'usd', value: 5e6, explain: '' }, noRate)).toBeNull();
    expect(yardstick(noRate!)).toBeNull();
  });

  it('a price per pound of coffee is not an exchange rate', () => {
    expect(localMoney(report('It pays $1.30 per pound of beans', 'Coffee fell to $1.20 per pound', '$2 per pound'))).toBeNull();
    expect(localMoney(report('Beans cost $1.90 per pound', '£3M of cash', '£4M of debt', '£5M, converted at $1.28 per £'))?.rate).toBe(1.28);
  });

  it('formats like the research does', () => {
    expect(formatLocal(1.5e9, pounds)).toBe('£1.5B');
    expect(formatLocal(999_900, pounds)).toBe('£1M');
    expect(formatLocal(-250_000, zloty)).toBe('−250K zł');
    expect(formatLocal(148e6, { symbol: 'NOK', name: 'Norwegian kroner', after: false, rate: 0.1006 })).toBe('NOK 148M');
    expect(yardstick(zloty)).toBe('10M zł is about $2.4M');
  });

  it('one line for the tabs, only when their text needs it', () => {
    expect(moneyLine(['Sales were £318M.'], pounds)).toBe('Amounts in £ are British pounds: £10M is about $13M.');
    expect(moneyLine(['At 376.5p a share.'], pounds)).toMatch(/An amount like 376\.5p is in pence: 100p is £1\.$/);
    expect(moneyLine(['Sales were £318M.'], pounds, 'MAB1')).toBe('MAB1 reports in British pounds (£): £10M is about $13M.');
    expect(moneyLine(['Sales grew 9%.'], pounds)).toBeNull();
    expect(moneyLine(['Sales were £318M.'], null)).toBeNull();
  });

  it('the demo has one of each', () => {
    expect(localMoney(demoReport)).toBeNull();
    expect(localMoney(demoKora)).toMatchObject({ symbol: '£', rate: 1.28 });
  });
});
