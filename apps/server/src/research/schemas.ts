import { z } from 'zod';

const grade = z.enum(['good', 'ok', 'bad']);
const point = z.object({ label: z.string(), value: z.number() });
const metricKey = z.enum([
  'revenueGrowth', 'freeCashFlow', 'roic', 'grossMargin', 'netCash',
  'shareCount', 'insiderOwnership', 'marketCap', 'priceToFcf', 'peRatio',
]);

export const CandidateSchema = z.object({
  ticker: z.string().min(1),
  name: z.string(),
  exchange: z.string().default(''),
  why: z.string(),
});
export type Candidate = z.infer<typeof CandidateSchema>;

export const DraftSchema = z.object({
  ticker: z.string(),
  name: z.string(),
  exchange: z.string().default(''),
  sector: z.string().default(''),
  oneLiner: z.string(),
  story: z.string(),
  fitScore: z.number().min(0).max(10),
  checklist: z.array(z.object({
    key: z.string(),
    label: z.string(),
    status: z.enum(['pass', 'fail', 'unclear']),
    note: z.string(),
  })),
  sections: z.array(z.object({
    id: z.enum(['growth', 'profitability', 'safety', 'price', 'owners']),
    verdict: z.string(),
    grade,
  })),
  metrics: z.array(z.object({
    key: metricKey,
    value: z.number().nullable(),
    explain: z.string(),
    series: z.array(point).optional(),
  })),
  twinEngines: z.object({
    earningsGrowthPct: z.number().nullable(),
    multipleNow: z.number().nullable(),
    multipleFair: z.number().nullable(),
    explain: z.string(),
  }),
  bull: z.array(z.string()),
  bear: z.array(z.string()),
  mustGoRight: z.array(z.string()),
  killSwitches: z.array(z.string()),
  sources: z.array(z.object({ title: z.string(), url: z.string() })),
});
export type Draft = z.infer<typeof DraftSchema>;

export const ChapterDraftSchema = z.object({
  title: z.string(),
  body: z.string(),
  findings: z.array(z.string()),
  scoreChange: z.number().min(-3).max(3),
  newBull: z.array(z.string()).default([]),
  newBear: z.array(z.string()).default([]),
  sources: z.array(z.object({ title: z.string(), url: z.string() })).default([]),
});
export type ChapterDraft = z.infer<typeof ChapterDraftSchema>;
