import fs from 'node:fs/promises';
import path from 'node:path';
import { DEFAULT_SETTINGS } from '@hb/shared';
import type { DbShape, Store } from './Store.ts';

const empty = (): DbShape => ({
  reports: [],
  holdings: [],
  settings: { ...DEFAULT_SETTINGS },
  todayReportId: null,
  focus: null,
  subscriptions: [],
  lastResearchDate: null,
});

export class FileStore implements Store {
  private file: string;
  /** Serialises writes so concurrent requests can't clobber each other. */
  private queue: Promise<unknown> = Promise.resolve();

  constructor(dir: string) {
    this.file = path.join(dir, 'db.json');
  }

  async read(): Promise<DbShape> {
    try {
      const raw = await fs.readFile(this.file, 'utf8');
      return { ...empty(), ...(JSON.parse(raw) as Partial<DbShape>) };
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') return empty();
      throw err;
    }
  }

  update<T>(fn: (db: DbShape) => T | Promise<T>): Promise<T> {
    const run = this.queue.then(async () => {
      const db = await this.read();
      const result = await fn(db);
      await fs.mkdir(path.dirname(this.file), { recursive: true });
      const tmp = `${this.file}.${process.pid}.tmp`;
      await fs.writeFile(tmp, JSON.stringify(db, null, 2));
      await fs.rename(tmp, this.file);
      return result;
    });
    this.queue = run.catch(() => undefined);
    return run;
  }
}
