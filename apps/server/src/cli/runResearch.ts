/** `npm run research:now -w @hb/server` — runs today's research once and prints the result. */
import { config } from '../config.ts';
import { FmpProvider } from '../data/fmpProvider.ts';
import { ResearchService } from '../research/researchService.ts';
import { FileStore } from '../store/FileStore.ts';

const research = new ResearchService(
  new FileStore(config.dataDir),
  config.fmpApiKey ? new FmpProvider(config.fmpApiKey) : null,
);
const result = await research.runDaily(true);
console.log(result.kind === 'skipped' ? 'Skipped' : `${result.kind}: ${result.report.ticker} — ${result.report.oneLiner}`);
