import type { Chapter } from '@hb/shared';
import { chapterQuestion } from '../../lib/digQuestion.ts';
import { Worded, useMarked } from '../../ui/PlainWords.tsx';

/**
 * The question a deep dive answers and its straight answer, before the full chapter
 * ("the question, then the short answer, then the detail"). Older dives have no answer: nothing shows.
 * `asked`: this dive answered the question *you* asked — it says so.
 */
export function DiveAnswer({ chapter, asked, goals }: {
  chapter: Pick<Chapter, 'angle' | 'answer' | 'goal'>; asked?: boolean;
  /** The report's "must go right" list — a dive that checked one of them quotes it. */
  goals?: readonly string[];
}) {
  const marked = useMarked(chapter.answer ? [chapter.answer] : []);
  if (!chapter.answer) return null;
  const q = chapterQuestion(chapter, goals);
  return (
    <div className={`dive-answer${asked ? ' asked' : ''}`}>
      <p className="dive-answer-q">
        {asked && <span className="dive-asked">You asked</span>}
        {q ?? 'The question'}
      </p>
      <p className="dive-answer-a"><span className="sr-only">Short answer: </span><Worded text={chapter.answer} segs={marked?.[0]} /></p>
    </div>
  );
}
