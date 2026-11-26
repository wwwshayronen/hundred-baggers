import { serve } from '@hono/node-server';
import { config } from './config.ts';
import { FmpProvider } from './data/fmpProvider.ts';
import { createApp } from './http/app.ts';
import { Scheduler } from './jobs/scheduler.ts';
import { PushService } from './push/pushService.ts';
import { ResearchService } from './research/researchService.ts';
import { FileStore } from './store/FileStore.ts';

const store = new FileStore(config.dataDir);
const provider = config.fmpApiKey ? new FmpProvider(config.fmpApiKey) : null;
if (!provider) console.warn('[data] FMP_API_KEY not set — Claude will gather numbers via web search');

const research = new ResearchService(store, provider);
const push = new PushService(store);
const scheduler = new Scheduler(store, research, push);

await scheduler.start();

serve({ fetch: createApp({ store, research, push, scheduler }).fetch, port: config.port }, (info) =>
  console.log(`[http] listening on :${info.port}`),
);
