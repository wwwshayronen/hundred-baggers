/**
 * The story in parts a beginner can scan. Claude's stories are 300–400 words in five paragraphs, always in the same
 * order (research/GUIDE.md): what it does, why customers pay, why it could grow, why others may miss it, the biggest
 * worry. This gives each paragraph its heading and its main point, and breaks up the rest. Never rewrites a sentence;
 * a story that doesn't follow the order is shown as it was written.
 */

export interface StoryPart {
  title: string;
  /** The point of this part: its opening sentence (or two, when the first is very short or a question). */
  lead: string;
  /** What follows, in short paragraphs. Empty when the lead says it all. */
  rest: string[];
}

/** Below this many words a story is short enough to show whole. */
export const FOLD_FROM_WORDS = 180;
const READ_WORDS_PER_MIN = 200;
const LEAD_MIN = 50;
const CHUNK_WORDS = 45;
/** Fewer words than this aren't worth a tap, or a paragraph of their own. */
const FEW_WORDS = 12;

export const wordCount = (s: string) => s.split(/\s+/).filter(Boolean).length;
export const readMinutes = (s: string) => Math.max(1, Math.round(wordCount(s) / READ_WORDS_PER_MIN));

/** A full stop that doesn't end a sentence: "Dr. Greschner", "the U.S. Forest Service", "Inc. sells". */
const ABBREVIATION = /(?:^|[\s("“])(?:Dr|Mr|Mrs|Ms|St|No|vs|Inc|Co|Corp|Ltd|approx|(?:[A-Z]\.)*[A-Z])\.$/;

/** Sentences exactly as written: joined with a space they give the paragraph back. */
export function splitSentences(para: string): string[] {
  const out: string[] = [];
  for (const piece of para.trim().split(/(?<=[.!?…]["”’')]?)\s+(?=["“‘'(]?[A-Z0-9£$€])/)) {
    const last = out[out.length - 1];
    if (last !== undefined && ABBREVIATION.test(last)) out[out.length - 1] = `${last} ${piece}`;
    else if (piece) out.push(piece);
  }
  return out;
}

/** An opening that is already a heading: "Why customers pay: …", "Why do people pay? …", "The biggest worry: …". */
const OWN_HEADING = /^(Why\b[^.:?!]{3,60}|The [^.:?!,]{0,20}\b(?:worry|worries|risks?|idea|hope))([:?])\s+(?=\S)/;

function titled(para: string, i: number, count: number): { title: string; text: string } | null {
  const own = OWN_HEADING.exec(para);
  if (own) {
    const text = para.slice(own[0].length);
    return { title: own[1]! + (own[2] === '?' ? '?' : ''), text: text[0]!.toUpperCase() + text.slice(1) };
  }
  const first = splitSentences(para)[0] ?? '';
  const as = (title: string) => ({ title, text: para });
  if (/\bbiggest (?:worr|risk)/i.test(first)) return as('The biggest worry');
  if (/\bmarket\b.*\bmiss/i.test(first)) return as('Why the market may be missing it');
  if (i === 0) return as('The company');
  if (/\b(?:pay|come|buy) because\b/i.test(first)) return as('Why customers pay');
  if (/\b(?:get|become|grow)\b.{0,12}\bbigger\b/i.test(first)) return as('Why it could get bigger');
  // Only the full five-part story says by its place what a paragraph is about.
  if (count === 5 && i === 1) return as('How it makes money');
  if (count === 5 && i === 2) return as('The growth story');
  return null;
}

function chunks(sentences: string[]): string[] {
  const out: string[] = [];
  let cur: string[] = [];
  for (const s of sentences) {
    const have = wordCount(cur.join(' '));
    if (have >= FEW_WORDS && have + wordCount(s) > CHUNK_WORDS) { out.push(cur.join(' ')); cur = []; }
    cur.push(s);
  }
  if (!cur.length) return out;
  // A few leftover words read better at the end of the paragraph before.
  if (out.length && wordCount(cur.join(' ')) < FEW_WORDS) out[out.length - 1] += ` ${cur.join(' ')}`;
  else out.push(cur.join(' '));
  return out;
}

/** The story's parts, or null when it is short or not written in the usual order (then show it as it is). */
export function storyParts(story: string): StoryPart[] | null {
  if (wordCount(story) < FOLD_FROM_WORDS) return null;
  const paras = story.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  if (paras.length < 3) return null;
  const parts: StoryPart[] = [];
  for (const [i, para] of paras.entries()) {
    const t = titled(para, i, paras.length);
    if (!t) return null;
    const all = splitSentences(t.text);
    let n = 1;
    while (n < all.length && (all.slice(0, n).join(' ').length < LEAD_MIN || all[n - 1]!.endsWith('?'))) n++;
    if (wordCount(all.slice(n).join(' ')) < FEW_WORDS) n = all.length;
    parts.push({ title: t.title, lead: all.slice(0, n).join(' '), rest: chunks(all.slice(n)) });
  }
  return parts;
}
