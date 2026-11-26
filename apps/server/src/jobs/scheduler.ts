import { Cron } from 'croner';
import type { Report } from '@hb/shared';
import { config } from '../config.ts';
import type { PushService } from '../push/pushService.ts';
import type { ResearchService } from '../research/researchService.ts';
import type { Store } from '../store/Store.ts';

/** "09:00" minus N minutes → cron "0 8 * * *" */
function cronAt(hhmm: string, minusMinutes = 0): string {
  const [h, m] = hhmm.split(':').map(Number) as [number, number];
  const total = (((h * 60 + m - minusMinutes) % 1440) + 1440) % 1440;
  return `${total % 60} ${Math.floor(total / 60)} * * *`;
}

export function notificationFor(report: Report): { title: string; body: string } {
  const day = report.chapters.length;
  return day > 1
    ? { title: `Deep dive day ${day}: ${report.ticker}`, body: report.chapters[day - 1]!.title }
    : { title: `Today's pick: ${report.ticker} · fit ${report.fitScore}/10`, body: report.oneLiner };
}

/**
 * Two daily jobs in the user's timezone:
 *  - research starts `researchLeadMinutes` before the notification time
 *  - the push goes out at the notification time (running research first if it hasn't finished)
 */
export class Scheduler {
  private jobs: Cron[] = [];

  constructor(private store: Store, private research: ResearchService, private push: PushService) {}

  async start() {
    this.stop();
    const { settings } = await this.store.read();
    const opts = { timezone: settings.timezone, protect: true };

    this.jobs.push(
      new Cron(cronAt(settings.notifyAt, config.researchLeadMinutes), opts, () =>
        this.research.runDaily().catch((e) => console.error('[research]', e)),
      ),
      new Cron(cronAt(settings.notifyAt), opts, () => this.notify().catch((e) => console.error('[notify]', e))),
    );
    console.log(`[scheduler] research ${config.researchLeadMinutes}m before ${settings.notifyAt}, push at ${settings.notifyAt} (${settings.timezone})`);
  }

  stop() {
    this.jobs.forEach((j) => j.stop());
    this.jobs = [];
  }

  async notify() {
    await this.research.runDaily(); // no-op when already done today
    const db = await this.store.read();
    const report = db.reports.find((r) => r.id === db.todayReportId);
    if (!report) return;
    const n = notificationFor(report);
    await this.push.broadcast({ ...n, url: '/#/today', tag: 'daily-report' });
  }
}
