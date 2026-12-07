import type { Chapter } from '@hb/shared';
import { DIG_QUESTIONS } from '../../lib/digQuestion.ts';

/**
 * The question a deep dive answers and its straight answer, before the full chapter
 * ("the question, then the short answer, then the detail"). Older dives have no answer: nothing shows.
 */
export function DiveAnswer({ chapter }: { chapter: Pick<Chapter, 'angle' | 'answer'> }) {
  if (!chapter.answer) return null;
  const q = chapter.angle ? DIG_QUESTIONS[chapter.angle]?.q : undefined;
  return (
    <div className="dive-answer">
      <p className="dive-answer-q">{q ?? 'The question'}</p>
      <p className="dive-answer-a"><span className="sr-only">Short answer: </span>{chapter.answer}</p>
    </div>
  );
}
