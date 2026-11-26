import type { Fundamentals, FundamentalsProvider } from './FundamentalsProvider.ts';

const BASE = 'https://financialmodelingprep.com/stable';

type Row = Record<string, unknown>;
const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

/** Financial Modeling Prep adapter (https://site.financialmodelingprep.com/developer/docs). */
export class FmpProvider implements FundamentalsProvider {
  readonly name = 'Financial Modeling Prep';
  constructor(private apiKey: string) {}

  private async get_<T = Row[]>(endpoint: string, params: Record<string, string>): Promise<T> {
    const qs = new URLSearchParams({ ...params, apikey: this.apiKey });
    const res = await fetch(`${BASE}/${endpoint}?${qs}`);
    if (!res.ok) throw new Error(`FMP ${endpoint} ${res.status}`);
    return (await res.json()) as T;
  }

  async get(ticker: string): Promise<Fundamentals | null> {
    const symbol = ticker.toUpperCase();
    const from = new Date(Date.now() - 10 * 365 * 864e5).toISOString().slice(0, 10);
    const [profile, income, cashflow, balance, prices] = await Promise.all([
      this.get_('profile', { symbol }),
      this.get_('income-statement', { symbol, period: 'annual', limit: '10' }),
      this.get_('cash-flow-statement', { symbol, period: 'annual', limit: '10' }),
      this.get_('balance-sheet-statement', { symbol, period: 'annual', limit: '10' }),
      this.get_('historical-price-eod/light', { symbol, from }).catch(() => [] as Row[]),
    ]);
    const p = profile[0];
    if (!p || income.length === 0) return null;

    // FMP returns newest first; charts want oldest first.
    const inc = [...income].reverse();
    const byYear = (rows: Row[]) => new Map(rows.map((r) => [String(r.fiscalYear ?? String(r.date).slice(0, 4)), r]));
    const cf = byYear(cashflow);
    const bs = byYear(balance);
    const years = inc.map((r) => String(r.fiscalYear ?? String(r.date).slice(0, 4)));

    // Monthly price points keep the payload small.
    const monthly = new Map<string, number>();
    for (const r of [...prices].reverse()) monthly.set(String(r.date).slice(0, 7), num(r.price ?? r.close));

    return {
      ticker: symbol,
      name: String(p.companyName ?? symbol),
      exchange: String(p.exchange ?? ''),
      sector: String(p.sector ?? ''),
      marketCap: num(p.marketCap) || null,
      years,
      revenue: inc.map((r) => num(r.revenue)),
      grossProfit: inc.map((r) => num(r.grossProfit)),
      netIncome: inc.map((r) => num(r.netIncome)),
      operatingIncome: inc.map((r) => num(r.operatingIncome)),
      taxRate: inc.map((r) => {
        const pre = num(r.incomeBeforeTax);
        return pre > 0 ? Math.min(Math.max(num(r.incomeTaxExpense) / pre, 0), 0.4) : 0.21;
      }),
      freeCashFlow: years.map((y) => num(cf.get(y)?.freeCashFlow)),
      cash: years.map((y) => num(bs.get(y)?.cashAndShortTermInvestments)),
      totalDebt: years.map((y) => num(bs.get(y)?.totalDebt)),
      equity: years.map((y) => num(bs.get(y)?.totalStockholdersEquity)),
      dilutedShares: inc.map((r) => num(r.weightedAverageShsOutDil)),
      priceHistory: [...monthly].map(([label, value]) => ({ label, value })),
    };
  }
}
