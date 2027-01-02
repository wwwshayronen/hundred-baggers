import type { Chapter, Grade, Report } from '@hb/shared';
import type { ReportTab } from '../app/routes.ts';
import { fitBand } from './fitExplain.ts';
import { localMoney, yardstick } from './localMoney.ts';

/**
 * "Listen to the research": a report turned into parts of short, speakable sentences for the browser's own voice.
 * The research is written for the eye (£344M, 12×, 8–10%); `speakable` turns that into words a phone voice reads
 * naturally ("344 million pounds", "12 times", "8 to 10 percent"). Pure, so it's tested without a voice.
 */

export type ListenPartId = 'intro' | 'story' | 'fit' | 'bull' | 'bear' | 'dive' | 'question' | 'looked' | 'found' | 'end';

export interface ListenPart {
  id: ListenPartId;
  /** Short title for the player: "The story". */
  title: string;
  /** What the listener hears, one sentence per item (one utterance each, so long text never cuts out). */
  sentences: string[];
  /** Where each sentence sits in the report (same length as `sentences`), for "Show me" in the player. */
  places?: (ListenPlace | null)[];
}

/** A spot in the report: the tab it's on (none = above the tabs) and its `data-spot` id. */
export interface ListenPlace { tab?: ReportTab; spot: string }

/** A sentence with where it sits in the report. */
type Placed = [string, ListenPlace | null];
const at = (place: ListenPlace | null, list: string[]): Placed[] => list.map((t) => [t, place]);

export interface ListenScript {
  parts: ListenPart[];
  words: number;
  /** Rounded up, at least 1 — at normal speed. */
  minutes: number;
}

/** Roughly how fast phone voices read at rate 1. */
export const WORDS_PER_MINUTE = 160;
export const LISTEN_RATES = [0.85, 1, 1.25] as const;
export type ListenRate = (typeof LISTEN_RATES)[number];

const CURRENCY: Record<string, string> = {
  '£': 'pounds', $: 'dollars', '€': 'euros', '₪': 'shekels', US$: 'US dollars', C$: 'Canadian dollars', CA$: 'Canadian dollars', A$: 'Australian dollars',
  zł: 'zloty', NOK: 'Norwegian kroner', SEK: 'Swedish kronor', DKK: 'Danish kroner', CHF: 'Swiss francs',
};
/** What can stand before an amount: £5, C$5M, NOK 5M. */
const MONEY = '(?:(?<![A-Za-z])(?:US|CA|C|A)\\$|(?<![A-Za-z])(?:NOK|SEK|DKK|CHF)(?=\\s?\\d)|[£$€₪])';
const SCALED = '(?:\\s?(bn|mn|tn|million|billion|trillion|[kKmMbBT])\\b)?';
const RANGE_RE = new RegExp(`(${MONEY})\\s?(\\d[\\d,]*(?:\\.\\d+)?)\\s?[–—-]\\s?(?:${MONEY})?\\s?(\\d[\\d,]*(?:\\.\\d+)?)${SCALED}`, 'g');
const AMOUNT_RE = new RegExp(`(${MONEY})\\s?(\\d[\\d,]*(?:\\.\\d+)?)${SCALED}`, 'g');
const SCALE: Record<string, string> = {
  k: 'thousand', K: 'thousand', m: 'million', M: 'million', mn: 'million', million: 'million',
  b: 'billion', B: 'billion', bn: 'billion', billion: 'billion', tn: 'trillion', T: 'trillion', trillion: 'trillion',
};
const WORDS: [RegExp, string][] = [
  [/\bROIC\b/g, 'return on capital'],
  [/\bROE\b/g, 'return on equity'],
  [/\bEPS\b/g, 'earnings per share'],
  [/\bP\/E\b/g, 'price to earnings'],
  [/\bEV\/EBITDA\b/g, 'value to cash profit'],
  [/\bEBITDA\b/g, 'cash profit'],
  [/\bYoY\b/gi, 'from a year earlier'],
  [/\bCAGR\b/g, 'yearly growth'],
  [/\be\.g\.,?/gi, 'for example'],
  [/\bi\.e\.,?/gi, 'that is'],
  [/\bvs\.?(?=\s)/gi, 'versus'],
  [/\bapprox\.?(?=\s)/gi, 'about'],
  [/\betc\./gi, 'and so on.'],
  [/\bU\.S\./g, 'US'],
  [/\bU\.K\./g, 'UK'],
  [/\b(Inc|Ltd|Corp|Co)\.(?=\s+[a-z])/g, '$1'],
  [/\bH1\b/g, 'the first half'],
  [/\bH2\b/g, 'the second half'],
  [/\bQ1\b/g, 'the first quarter'],
  [/\bQ2\b/g, 'the second quarter'],
  [/\bQ3\b/g, 'the third quarter'],
  [/\bQ4\b/g, 'the fourth quarter'],
  [/\bFY\s?'?(\d{2,4})\b/g, 'financial year $1'],
];

/** Research prose → words a phone voice reads naturally. */
export function speakable(text: string): string {
  let s = text
    // Markdown-light leftovers: links keep their words, emphasis and headings lose their marks.
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/https?:\/\/\S+/g, 'a link')
    .replace(/[*_`]+/g, '')
    .replace(/^#+\s*/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
  for (const [re, to] of WORDS) s = s.replace(re, to);
  s = s
    // ~£356M → about £356M
    .replace(/~\s?/g, 'about ')
    .replace(/≈\s?/g, 'about ')
    // £20–30M → 20 to 30 million pounds; £16–£17 → 16 to 17 pounds (the money word is said once, at the end)
    .replace(RANGE_RE,
      (_m, cur: string, a: string, b: string, scale?: string) => `${a} to ${b}${scale ? ` ${SCALE[scale]}` : ''} ${CURRENCY[cur]}`)
    // 8–10% → 8 to 10%
    .replace(/(\d)\s?[–—-]\s?([£$€]?\d)/g, '$1 to $2')
    // 130+ dealers → 130 or more dealers; 10%+ → 10% or more
    .replace(/(\d(?:%|\s?(?:bn|mn|tn|[kKmMbBT]))?)\+(?=[\s,.;:)]|$)/g, '$1 or more')
    // (+16%) → (up 16%), (−6%) → (down 6%)
    .replace(/(^|[\s(])\+(?=[£$€]?\d)/g, '$1up ')
    .replace(/(^|[\s(])[−-](?=[£$€]?\d)/g, '$1down ')
    // £344M → 344 million pounds; $1.5bn → 1.5 billion dollars; £25.4 → 25.4 pounds
    .replace(AMOUNT_RE,
      (_m, cur: string, num: string, scale?: string) => `${num}${scale ? ` ${SCALE[scale]}` : ''} ${CURRENCY[cur]}`)
    // to 30 million pounds after "20 to": "20 to 30 million pounds" already reads fine; a lone "£20 to" keeps "20 pounds to"
    // 1.2M orders → 1.2 million orders
    .replace(/(\d)\s?(bn|mn|tn)\b/g, (_m, d: string, sc: string) => `${d} ${SCALE[sc]}`)
    .replace(/(\d)(M|B|K)\b/g, (_m, d: string, sc: string) => `${d} ${SCALE[sc]}`)
    // 35 zł, złoty → zloty (an English voice stumbles over ł); 5M NOK → 5 million Norwegian kroner
    .replace(/zł(?:oty|otych|otys)?(?![a-zł])/g, 'zloty')
    .replace(/(\d(?:\s(?:thousand|million|billion|trillion))?)\s?(NOK|SEK|DKK|CHF)\b/g, (_m, n: string, cur: string) => `${n} ${CURRENCY[cur]}`)
    // 6p → 6 pence
    .replace(/(\d)p\b/g, '$1 pence')
    // 12× / 12x → 12 times
    .replace(/(\d)\s?[×x](?![\w])/g, '$1 times')
    .replace(/%/g, ' percent')
    .replace(/\s?&\s?/g, ' and ')
    .replace(/\s?→\s?/g, ' to ')
    // 5 dollars/share → 5 dollars per share; and/or → or; Monogram/Zimmer → Monogram and Zimmer; products / acquirer → products, acquirer
    .replace(/\band\/or\b/gi, 'or')
    .replace(/(\d(?:\s(?:pounds|dollars|euros|pence|percent))?)\s?\/\s?([a-z])/g, '$1 per $2')
    .replace(/(\w)\s+\/\s+(\w)/g, '$1, $2')
    .replace(/([A-Za-z])\/([A-Za-z])/g, '$1 and $2')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .trim();
  return s;
}

const MAX_SENTENCE = 240;

/** Split into sentences short enough for one utterance (some phone voices stop after ~15 seconds). */
export function sentences(text: string): string[] {
  const out: string[] = [];
  for (const para of text.split(/\n\s*\n/)) {
    const spoken = speakable(para);
    if (!spoken) continue;
    for (const s of spoken.split(/(?<=[.!?…])["”’)]?\s+(?=["“(]?[A-Z0-9])/)) {
      const t = s.trim();
      if (!t) continue;
      if (t.length <= MAX_SENTENCE) { out.push(t); continue; }
      // Too long: break at ; then , keeping pieces as long as allowed.
      let cur = '';
      for (const piece of t.split(/(?<=[;,])\s+/)) {
        if (cur && (cur.length + piece.length + 1) > MAX_SENTENCE) { out.push(cur); cur = piece; }
        else cur = cur ? `${cur} ${piece}` : piece;
      }
      if (cur) out.push(cur);
    }
  }
  return out;
}

const ORDINALS = ['First', 'Second', 'Third', 'Fourth', 'Fifth'];
const ensureStop = (s: string) => (/[.!?…]["”’)]?$/.test(s.trim()) ? s.trim() : `${s.trim()}.`);
/**
 * "First, the plant…" reads better than "First, The plant…" — but "Houston" must keep its capital. A word is taken
 * for a name when the research also writes it with a capital in the middle of a sentence.
 */
export const lowerFirst = (s: string, names: ReadonlySet<string> = new Set()) => {
  const word = /^[A-Z][a-z]+/.exec(s)?.[0];
  return word && !names.has(word) ? s[0]!.toLowerCase() + s.slice(1) : s;
};

/** Capitalised words that appear mid-sentence anywhere in these texts: names of places, firms, products. */
export function namesIn(texts: readonly string[]): Set<string> {
  const out = new Set<string>();
  for (const t of texts) for (const m of t.matchAll(/(?<=[a-z0-9,;:)]\s+)[A-Z][a-z]+/g)) out.add(m[0]);
  return out;
}

function listed(items: readonly string[], names?: ReadonlySet<string>): string[] {
  return listedAt(items, null, names).map(([t]) => t);
}

/** "First, … Second, …" — each item's sentences placed on its line in the report (`<prefix>-<index>`). */
function listedAt(items: readonly string[], prefix: { tab: ReportTab; spot: string } | null, names?: ReadonlySet<string>): Placed[] {
  const lines = items.map((item, i) => ({ item: item.trim(), i })).filter((l) => l.item);
  return lines.flatMap(({ item, i }, n) => {
    const lead = lines.length === 1 ? '' : `${ORDINALS[n] ?? 'Also'}, `;
    return at(prefix && { tab: prefix.tab, spot: `${prefix.spot}-${i}` }, sentences(ensureStop(`${lead}${lead ? lowerFirst(item, names) : item}`)));
  });
}

const GRADE_WORD: Record<Grade, string> = { good: 'Strong', ok: 'Okay', bad: 'Weak' };

/** "December 18" — dates are read without the year unless it's not this year. */
export function spokenDate(iso: string, now = new Date()): string {
  const d = new Date(iso.length <= 10 ? `${iso}T12:00:00Z` : iso);
  if (Number.isNaN(d.getTime())) return '';
  const opts: Intl.DateTimeFormatOptions = { month: 'long', day: 'numeric', timeZone: 'UTC' };
  if (d.getUTCFullYear() !== now.getUTCFullYear()) opts.year = 'numeric';
  return d.toLocaleDateString('en-US', opts);
}

/** A number of things, said: "one reason", "three reasons". */
export function countWords(n: number, one: string, many = `${one}s`): string {
  const w = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][n] ?? String(n);
  return `${w} ${n === 1 ? one : many}`;
}

type ScriptInput = Pick<Report, 'name' | 'exchange' | 'sector' | 'whatTheyDo' | 'oneLiner' | 'story' | 'fitScore' | 'sections' | 'bull' | 'bear' | 'mustGoRight' | 'killSwitches' | 'chapters'>;

/** How each currency sounds once `speakable` has been over it — the short word, so "pounds" and "10 million pounds" both match. */
const SPOKEN_MONEY: Record<string, RegExp> = { '£': /\d(?: (?:thousand|\w+illion))? pounds\b|\bpence\b/ };
const spokenMoney = (symbol: string) => SPOKEN_MONEY[symbol] ?? new RegExp(`\\b${CURRENCY[symbol]}\\b`);

/**
 * A company that doesn't report in dollars: says whose money it is and what it's worth, once, before the first amount.
 * It opens the part that amount is in, so it never cuts into the story — except in the opening part, where the
 * company's name comes first.
 */
function withMoneyNote(parts: ListenPart[], report: Pick<Report, 'name' | 'sections'>): ListenPart[] {
  const m = localMoney(report);
  if (!m) return parts;
  const re = spokenMoney(m.symbol);
  const p = parts.findIndex((x) => x.sentences.some((s) => re.test(s)));
  if (p < 0) return parts;
  const part = parts[p]!;
  let i = p === 0 ? Math.max(1, part.sentences.findIndex((s) => re.test(s))) : 0;
  // "The short answer: A little. [note] It saves £1.5M" would cut the answer in two: go before the answer starts.
  for (let k = i; k > 0; k--) if (/^(?:What they do|In one line|The short answer): /.test(part.sentences[k]!)) { i = k; break; }
  const y = yardstick(m);
  const note = [`${report.name} reports in ${m.symbol === 'zł' ? 'Polish zloty' : m.name}.`, ...(y ? [`${speakable(y).replace(/dollars$/, 'US dollars')}.`] : [])];
  const put = <T,>(xs: T[], add: T[]) => [...xs.slice(0, i), ...add, ...xs.slice(i)];
  const place: ListenPlace = { tab: 'numbers', spot: 'money-note' };
  const noted = { ...part, sentences: put(part.sentences, note), ...(part.places ? { places: put(part.places, note.map(() => place)) } : {}) };
  return parts.map((x, k) => (k === p ? noted : x));
}

export function listenScript(report: ScriptInput, now = new Date()): ListenScript {
  const parts: ListenPart[] = [];
  const push = (id: ListenPartId, title: string, s: Placed[]) => {
    if (s.length) parts.push({ id, title, sentences: s.map(([t]) => t), places: s.map(([, p]) => p) });
  };

  const names = namesIn([report.whatTheyDo ?? '', report.oneLiner, report.story, ...report.bull, ...report.bear, ...report.mustGoRight,
    ...report.killSwitches, ...report.sections.map((x) => x.verdict), ...report.chapters.flatMap((c) => [c.body, ...c.findings])]);
  push('intro', 'In short', [
    ...at({ spot: 'name' }, sentences(ensureStop(`${report.name}. Listed on ${report.exchange}, in ${lowerFirst(report.sector)}`))),
    ...(report.whatTheyDo ? at({ spot: 'what-they-do' }, sentences(`What they do: ${ensureStop(report.whatTheyDo)}`)) : []),
    ...at({ spot: 'one-liner' }, sentences(`In one line: ${ensureStop(report.oneLiner)}`)),
  ]);

  push('story', 'The story', at({ tab: 'story', spot: 'story' }, sentences(report.story)));

  const band = fitBand(report.fitScore);
  const score: ListenPlace = { spot: 'fit-score' };
  push('fit', 'The 100× fit', [
    [`Claude gives it ${report.fitScore.toFixed(1)} out of 10 for how well it fits the 100-bagger profile: ${band.label.toLowerCase()}.`, score],
    ...at(score, sentences(band.line)),
    ...(report.sections.length ? at({ tab: 'numbers', spot: `section-${report.sections[0]!.id}` }, [`Here’s how it did on the ${countWords(report.sections.length, 'big question')}.`]) : []),
    ...report.sections.flatMap((s) => at({ tab: 'numbers', spot: `section-${s.id}` }, sentences(`${ensureStop(s.title)} ${GRADE_WORD[s.grade]}. ${ensureStop(s.verdict)}`))),
  ]);

  if (report.bull.length) push('bull', 'Why it could work', [
    [`${capitalize(countWords(report.bull.length, 'reason'))} it could work.`, { tab: 'risks', spot: 'bull' }],
    ...listedAt(report.bull, { tab: 'risks', spot: 'bull' }, names),
  ]);

  const bear: Placed[] = [];
  if (report.bear.length) bear.push([`${capitalize(countWords(report.bear.length, 'thing'))} that could go wrong.`, { tab: 'risks', spot: 'bear' }], ...listedAt(report.bear, { tab: 'risks', spot: 'bear' }, names));
  if (report.mustGoRight.length) bear.push(['For this to work, these must go right.', { tab: 'risks', spot: 'must' }], ...listedAt(report.mustGoRight, { tab: 'risks', spot: 'must' }, names));
  if (report.killSwitches.length) bear.push(['And Claude would rethink it if any of these happen.', { tab: 'risks', spot: 'kill' }], ...listedAt(report.killSwitches, { tab: 'risks', spot: 'kill' }, names));
  push('bear', 'What could go wrong', bear);

  const dive = [...report.chapters].filter((c) => c.day > 1).sort((a, b) => b.day - a.day)[0];
  if (dive) {
    const when = spokenDate(dive.date, now);
    push('dive', 'Latest deep dive', at({ tab: 'dives', spot: `day-${dive.day}` }, [
      ...sentences(ensureStop(`The latest deep dive${when ? `, from ${when}` : ''}: ${dive.title}`)),
      ...(dive.answer ? sentences(dive.answer) : []),
      ...(dive.findings.length ? ['What it found.', ...listed(dive.findings, names)] : []),
    ]));
  }

  push('end', 'The end', at(null, [
    `That’s the research on ${report.name}.`,
    'It’s written by Claude to help you think, not financial advice. Small companies can lose most of their value.',
  ]));

  return tally(withMoneyNote(parts, report));
}

/** Where the sentence being read sits in the report, or null (the closing line, a deep dive heard on its own). */
export function placeAt(script: ListenScript, part: number, sentence: number): ListenPlace | null {
  return script.parts[part]?.places?.[sentence] ?? null;
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const tally = (parts: ListenPart[]): ListenScript => {
  const words = parts.reduce((n, p) => n + p.sentences.reduce((m, s) => m + s.split(/\s+/).length, 0), 0);
  return { parts, words, minutes: Math.max(1, Math.ceil(words / WORDS_PER_MINUTE)) };
};

/** "up by 0.6" / "down by 0.4" / null when it didn't move. */
function movedWords(change: number): string | null {
  if (Math.abs(change) < 0.05) return null;
  return `${change > 0 ? 'up' : 'down'} by ${Math.abs(change).toFixed(1)}`;
}

/**
 * One deep dive on its own — for "Listen to this dive" on the Deep dives tab and on Today. The question, the short
 * answer, what Claude looked at, what it found, how it moved the score, and the never-advice line.
 */
export function diveScript(report: Pick<Report, 'name' | 'ticker' | 'sections'>, dive: Chapter, now = new Date()): ListenScript {
  const parts: ListenPart[] = [];
  const push = (id: ListenPartId, title: string, s: string[]) => { if (s.length) parts.push({ id, title, sentences: s }); };
  const when = spokenDate(dive.date, now);
  push('question', 'The question', [
    `A deep dive on ${report.name}, day ${dive.day}${when ? `, from ${when}` : ''}.`,
    ...sentences(ensureStop(dive.title)),
    ...(dive.answer ? sentences(`The short answer: ${ensureStop(dive.answer)}`) : []),
  ]);
  push('looked', 'What Claude looked at', sentences(dive.body));
  push('found', 'What Claude found', dive.findings.length ? listed(dive.findings, namesIn([dive.body, dive.answer ?? '', ...dive.findings])) : []);
  const moved = movedWords(dive.scoreChange);
  push('end', 'The end', [
    moved ? `This dive moved the 100-bagger fit score ${moved}.` : 'This dive left the 100-bagger fit score where it was.',
    'It’s written by Claude to help you think, not financial advice.',
  ]);
  return tally(withMoneyNote(parts, report));
}

/** Under "Listen to this dive": "About 2 min · answer and findings" — one line on a phone. */
export function diveBlurb(script: ListenScript, dive: Pick<Chapter, 'answer'>): string {
  const has = (id: ListenPartId) => script.parts.some((p) => p.id === id);
  const what = dive.answer && has('found') ? 'answer and findings' : dive.answer ? 'the short answer' : has('found') ? 'what Claude found' : 'what Claude looked at';
  return `About ${script.minutes} min · ${what}`;
}

/* ── Where you stopped (this device) ─────────────────────────────────────────────────────────────────── */

/** Saved by part id (not index), so a script that gains a part (a new deep dive) still finds the place. */
export interface ListenSpot { part: ListenPartId; sentence: number; at: number }
export type ListenSpots = Record<string, ListenSpot>;

/** Spots older than this are forgotten: after a month, starting over is kinder than "carry on". */
export const SPOT_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_SPOTS = 40;

/** Where to carry on from, or null when there's nothing worth carrying on (barely started, at the end, stale). */
export function resumeAt(script: ListenScript, spot: ListenSpot | undefined, now = Date.now()): { part: number; sentence: number } | null {
  if (!spot || now - spot.at > SPOT_MAX_AGE_MS || spot.part === 'end') return null;
  let part = script.parts.findIndex((p) => p.id === spot.part);
  if (part < 0) return null;
  let sentence = Math.max(0, spot.sentence);
  if (sentence >= script.parts[part]!.sentences.length) { part++; sentence = 0; }
  if (part >= script.parts.length || script.parts[part]!.id === 'end') return null;
  if (part === 0 && sentence <= 1) return null;
  return { part, sentence };
}

/** "From What could go wrong · about 3 min left" — under "Carry on listening". */
export function resumeLine(script: ListenScript, at: { part: number; sentence: number }, rate = 1): string {
  const title = script.parts[at.part]?.title ?? '';
  const left = minutesLeft(script, at.part, at.sentence, rate);
  return `From ${title} · about ${left} min left`;
}

/** Saves (or with null, forgets) one spot; keeps only the newest few dozen. */
export function withSpot(spots: ListenSpots, key: string, spot: ListenSpot | null): ListenSpots {
  const next = { ...spots };
  delete next[key];
  if (spot) next[key] = spot;
  const keys = Object.keys(next);
  if (keys.length > MAX_SPOTS) {
    keys.sort((a, b) => next[a]!.at - next[b]!.at).slice(0, keys.length - MAX_SPOTS).forEach((k) => delete next[k]);
  }
  return next;
}

/** Reads saved spots from untrusted storage text: anything malformed is dropped. */
export function parseSpots(raw: string | null): ListenSpots {
  if (!raw) return {};
  try {
    const v: unknown = JSON.parse(raw);
    if (!v || typeof v !== 'object') return {};
    const out: ListenSpots = {};
    for (const [k, s] of Object.entries(v as Record<string, unknown>)) {
      const o = s as Partial<ListenSpot> | null;
      if (o && typeof o.part === 'string' && Number.isInteger(o.sentence) && typeof o.at === 'number') out[k] = { part: o.part as ListenPartId, sentence: o.sentence!, at: o.at };
    }
    return out;
  } catch { return {}; }
}

/** What the start button says under its title: "About 6 min · the story, the fit, the risks". */
export function listenBlurb(script: ListenScript): string {
  const has = (id: ListenPartId) => script.parts.some((p) => p.id === id);
  const bits = ['the story', 'the fit', has('bear') ? 'the risks' : null, has('dive') ? 'the latest dive' : null].filter(Boolean);
  return `About ${script.minutes} min · ${bits.join(', ')}`;
}

/** Where you are, for the player and screen readers: "Part 2 of 6 · The story". */
export function partLabel(script: ListenScript, part: number): string {
  const p = script.parts[part];
  return p ? `${part + 1} of ${script.parts.length} · ${p.title}` : '';
}

/** Minutes left from (part, sentence), at a speed — "About 4 min left". */
export function minutesLeft(script: ListenScript, part: number, sentence: number, rate = 1): number {
  let words = 0;
  script.parts.forEach((p, i) => {
    if (i < part) return;
    p.sentences.forEach((s, j) => { if (i > part || j >= sentence) words += s.split(/\s+/).length; });
  });
  return Math.max(words ? 1 : 0, Math.ceil(words / (WORDS_PER_MINUTE * rate)));
}

export const nextRate = (r: number): ListenRate => LISTEN_RATES[(LISTEN_RATES.indexOf(r as ListenRate) + 1) % LISTEN_RATES.length]!;
export const rateLabel = (r: number) => `${r}×`;

/* ── Voices ──────────────────────────────────────────────────────────────────────────────────────────── */

/** The parts of a browser voice we use (SpeechSynthesisVoice, but testable without one). */
export interface VoiceLike { name: string; lang: string; voiceURI: string; default?: boolean; localService?: boolean }
export interface VoiceChoice { uri: string; name: string; accent: string }

const ACCENTS: Record<string, string> = {
  US: 'American', GB: 'British', UK: 'British', AU: 'Australian', IE: 'Irish', IN: 'Indian', ZA: 'South African',
  NZ: 'New Zealand', CA: 'Canadian', SG: 'Singapore', SC: 'Scottish', NG: 'Nigerian', KE: 'Kenyan', PH: 'Philippine',
  HK: 'Hong Kong',
};
/* Joke and sound-effect voices some computers ship with — never a good way to hear research. */
const NOVELTY = /^(albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|good news|hysterical|jester|organ|superstar|trinoids|whisper|wobble|zarvox|pipe organ)$/i;

/** "en-GB" → "British English"; plain "en" → "English". */
export function accentOf(lang: string): string {
  const region = lang.split(/[-_]/)[1]?.toUpperCase();
  const a = region ? ACCENTS[region] : undefined;
  return a ? `${a} English` : 'English';
}

/** "Microsoft Aria Online (Natural) - English (United States)" → "Aria"; "Google UK English Female" → "UK English Female". */
export function voiceName(name: string): string {
  const n = name.replace(/^(Microsoft|Google|Apple)\s+/i, '').replace(/\s+(Online|Desktop)\b.*$/i, '').replace(/\s*[-–]\s*English.*$/i, '').replace(/\s*\(.*\)\s*$/, '').trim();
  return n || name.trim();
}

/**
 * The English voices worth offering, best first: your own accent (from the phone's language), then American and
 * British, then the rest; voices on the phone before online ones; no joke voices, no repeats, at most `max`.
 */
export function englishVoices(voices: readonly VoiceLike[], userLang = 'en-US', max = 12): VoiceChoice[] {
  const mine = accentOf(userLang);
  const rank = (accent: string) => (accent === mine ? 0 : accent === 'American English' ? 1 : accent === 'British English' ? 2 : 3);
  const seen = new Set<string>();
  return voices
    .filter((v) => /^en([-_]|$)/i.test(v.lang) && !NOVELTY.test(v.name.trim()))
    .map((v) => ({ v, name: voiceName(v.name), accent: accentOf(v.lang) }))
    .filter(({ name, accent }) => { const k = `${name}|${accent}`; if (seen.has(k)) return false; seen.add(k); return true; })
    .sort((a, b) => rank(a.accent) - rank(b.accent) || Number(b.v.localService ?? false) - Number(a.v.localService ?? false)
      || a.accent.localeCompare(b.accent) || a.name.localeCompare(b.name))
    .slice(0, max)
    .map(({ v, name, accent }) => ({ uri: v.voiceURI, name, accent }));
}

/** The saved voice when this phone still has it — otherwise none (the phone's own default reads). */
export function pickVoice<V extends VoiceLike>(voices: readonly V[], uri: string | null | undefined): V | null {
  return (uri && voices.find((v) => v.voiceURI === uri)) || null;
}

/** A sentence split for the read-along caption: words keep their trailing space, so joined they are the sentence. */
export function captionWords(sentence: string): { text: string; start: number }[] {
  const out: { text: string; start: number }[] = [];
  const re = /\S+\s*/g;
  for (let m = re.exec(sentence); m; m = re.exec(sentence)) out.push({ text: m[0], start: m.index });
  return out;
}

/** Which word (index) the voice is on, given a character position — the word that starts at or before it. */
export function wordAt(words: readonly { start: number }[], char: number): number {
  let i = 0;
  while (i + 1 < words.length && words[i + 1]!.start <= char) i++;
  return i;
}

/**
 * Where the voice probably is when the phone doesn't say (no word events): by time, at the speed it reads.
 * Never runs past the last word, so a slow voice doesn't leave the caption ahead of it.
 */
export function estimateChar(sentence: string, elapsedMs: number, rate = 1): number {
  const words = Math.max(1, sentence.split(/\s+/).filter(Boolean).length);
  const msPerChar = (60_000 / (WORDS_PER_MINUTE * rate)) * words / Math.max(1, sentence.length);
  const lastWord = sentence.length - (sentence.trimEnd().split(/\s+/).pop()?.length ?? 0);
  return Math.max(0, Math.min(lastWord, Math.floor(elapsedMs / msPerChar)));
}
