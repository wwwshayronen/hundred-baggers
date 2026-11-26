import path from 'node:path';

function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing required env var ${name} (see .env.example)`);
  return v;
}

export const config = {
  port: Number(process.env.PORT ?? 8787),
  /** Optional shared secret. When set, every /api call needs `Authorization: Bearer <token>`. */
  appToken: process.env.APP_TOKEN ?? '',
  dataDir: process.env.DATA_DIR ?? path.resolve('data'),
  webDist: process.env.WEB_DIST ?? path.resolve('../web/dist'),

  anthropic: {
    apiKey: () => required('ANTHROPIC_API_KEY'),
    model: process.env.CLAUDE_MODEL ?? 'claude-opus-5-5',
    maxSearches: Number(process.env.CLAUDE_MAX_SEARCHES ?? 12),
  },

  /** Financial Modeling Prep — optional, gives exact numbers for the charts. */
  fmpApiKey: process.env.FMP_API_KEY ?? '',

  push: {
    publicKey: process.env.VAPID_PUBLIC_KEY ?? '',
    privateKey: process.env.VAPID_PRIVATE_KEY ?? '',
    subject: process.env.VAPID_SUBJECT ?? 'mailto:you@example.com',
  },

  /** Minutes before the notification time that research starts. */
  researchLeadMinutes: Number(process.env.RESEARCH_LEAD_MINUTES ?? 60),
};
