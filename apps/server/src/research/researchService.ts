import type { Report } from '@hb/shared';
import type { FundamentalsProvider } from '../data/FundamentalsProvider.ts';
import type { Store } from '../store/Store.ts';
import { askJson } from './claudeClient.ts';
import { assembleReport } from './assembleReport.ts';
import { chapterPrompt, pickPrompt, reportPrompt, systemPrompt } from './prompts.ts';
import { CandidateSchema, ChapterDraftSchema, DraftSchema } from './schemas.ts';

export type RunResult = { kind: 'new-pick' | 'deep-dive'; report: Report } | { kind: 'skipped' };

const today = (tz: string) => new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date());

export class ResearchService {
  private running: Promise<RunResult> | null = null;

  constructor(private store: Store, private provider: FundamentalsProvider | null) {}

  /** Runs today's research once. Safe to call repeatedly (deduped per day). */
  runDaily(force = false): Promise<RunResult> {
    this.running ??= this.run(force).finally(() => (this.running = null));
    return this.running;
  }

  private async run(force: boolean): Promise<RunResult> {
    const db = await this.store.read();
    const date = today(db.settings.timezone);
    if (!force && db.lastResearchDate === date) return { kind: 'skipped' };

    if (db.focus) {
      const report = db.reports.find((r) => r.id === db.focus!.reportId);
      if (report) return this.continueResearch(report, date);
    }
    return this.newPick(date);
  }

  private async newPick(date: string): Promise<RunResult> {
    const db = await this.store.read();
    const cutoff = Date.now() - db.settings.noRepeatMonths * 30 * 864e5;
    const exclude = new Set([
      ...db.holdings.map((h) => h.ticker),
      ...db.reports.filter((r) => Date.parse(r.createdAt) > cutoff || r.status === 'passed').map((r) => r.ticker),
    ]);

    const candidate = await askJson(systemPrompt, pickPrompt(db.settings, [...exclude]), CandidateSchema);
    const fundamentals = this.provider
      ? await this.provider.get(candidate.ticker).catch((e) => (console.warn('[data]', e.message), null))
      : null;
    const draft = await askJson(systemPrompt, reportPrompt(candidate.ticker, candidate.why, fundamentals), DraftSchema);
    const report = assembleReport(draft, fundamentals, candidate.why);

    await this.store.update((d) => {
      d.reports.unshift(report);
      d.todayReportId = report.id;
      d.lastResearchDate = date;
    });
    return { kind: 'new-pick', report };
  }

  private async continueResearch(report: Report, date: string): Promise<RunResult> {
    const day = report.chapters.length + 1;
    const ch = await askJson(systemPrompt, chapterPrompt(report, day), ChapterDraftSchema);

    const updated = await this.store.update((d) => {
      const r = d.reports.find((x) => x.id === report.id)!;
      r.chapters.push({ day, date, title: ch.title, body: ch.body, findings: ch.findings, scoreChange: ch.scoreChange });
      r.fitScore = Math.min(10, Math.max(0, Math.round((r.fitScore + ch.scoreChange) * 10) / 10));
      r.bull.push(...ch.newBull);
      r.bear.push(...ch.newBear);
      const known = new Set(r.sources.map((s) => s.url));
      r.sources.push(...ch.sources.filter((s) => !known.has(s.url)));
      d.todayReportId = r.id;
      d.lastResearchDate = date;
      return r;
    });
    return { kind: 'deep-dive', report: updated };
  }
}
