import { useSyncExternalStore } from 'react';
import type { IconName } from '../ui/Icon.tsx';
import { storage } from './storage.ts';

/** One page of the first-run "how this works" tour. Plain words, honest about risk. */
export interface IntroStep {
  id: string;
  icon: IconName;
  eyebrow: string;
  title: string;
  body: string;
  /** Short supporting points shown as a checklist under the body. */
  points: string[];
}

export const INTRO_STEPS: IntroStep[] = [
  {
    id: 'what',
    icon: 'sparkle',
    eyebrow: 'Welcome',
    title: 'What’s a 100-bagger?',
    body: 'A stock that grows 100 times: $100 becomes $10,000. They’re rare, and they almost always start as small companies few people have heard of — then grow steadily for 10 to 20 years.',
    points: ['Small today, much bigger later', 'Growth that lasts for years, not months', 'Owners who stay patient'],
  },
  {
    id: 'research',
    icon: 'today',
    eyebrow: 'Every morning',
    title: 'One company a day, researched for you',
    body: 'At 9:00 Claude picks one small company that matches your filters and explains it in plain words: what it does, what has to go right, and what could go wrong.',
    points: ['Tap ⓘ next to any number to learn what it means', 'See when it was researched and every source', 'Change what Claude looks for in Setup'],
  },
  {
    id: 'decide',
    icon: 'portfolio',
    eyebrow: 'Your call',
    title: 'You decide — and build “My 10”',
    body: 'Add a company to your 10, put it on a watchlist, keep researching, or pass. The idea: own about ten, hold them for years, and let one or two big winners carry the rest.',
    points: ['Write down why you bought it', 'Check the story every few months, not the daily price', 'Try “what if” numbers in Simulate'],
  },
  {
    id: 'risk',
    icon: 'shield',
    eyebrow: 'Be honest with yourself',
    title: 'Most picks won’t make it',
    body: 'Small companies are risky. Many will grow slowly, some will lose money. This app is research to learn from — not advice — and it never buys or sells anything for you.',
    points: ['Only use money you won’t need for years', 'Spread it out — never one stock', 'When unsure, keep researching'],
  },
];

const SEEN_KEY = 'hb.introSeenAt';
const listeners = new Set<() => void>();
let forcedOpen = false;

/** Whether the tour should be on screen: first visit, or reopened from Setup. */
export function introOpen(): boolean {
  return forcedOpen || storage.get<number | null>(SEEN_KEY, null) === null;
}

function emit() {
  listeners.forEach((l) => l());
}

/** Mark the tour as seen (finished or skipped) and close it. */
export function finishIntro(now = Date.now()) {
  storage.set(SEEN_KEY, now);
  forcedOpen = false;
  emit();
}

/** Show the tour again (Setup → "How this app works"). */
export function reopenIntro() {
  forcedOpen = true;
  emit();
}

export function useIntroOpen(): boolean {
  return useSyncExternalStore((cb) => (listeners.add(cb), () => void listeners.delete(cb)), introOpen);
}

/** Clamp a step index into the tour; returns whether it's the last page. */
export function stepAt(index: number): { index: number; step: IntroStep; last: boolean; first: boolean } {
  const i = Math.max(0, Math.min(INTRO_STEPS.length - 1, Math.trunc(index) || 0));
  return { index: i, step: INTRO_STEPS[i]!, first: i === 0, last: i === INTRO_STEPS.length - 1 };
}
