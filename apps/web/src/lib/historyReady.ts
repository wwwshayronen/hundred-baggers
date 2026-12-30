import type { TipRequest } from '@hb/shared';
import { ROUND_SIZE } from './lookBack.ts';
import { walkMinutes } from './undecided.ts';
import { isNewAnswer, orderTips, tipName } from './yourTips.ts';

/**
 * "Ready for you" at the top of History: anything new or ready, one line each, so it's seen without scrolling past
 * every company. What's only *there* (tips you've read, a look-back that isn't due yet) stays under the list.
 */

export interface ReadyRow {
  key: 'tips' | 'waiting' | 'lookback';
  text: string;
  /** Roughly how long it takes ("3 min"), or that it's new. */
  note: string;
  /** For `tips`: the one answer to open, or undefined to open the list. */
  tipKey?: string;
}

type Tip = Pick<TipRequest, 'key' | 'query' | 'askedAt' | 'answer' | 'answeredAt' | 'seenAt'>;

/** An answer you asked for comes first, then picks that wait on you, then calls to look back on. */
export function readyRows({ tips, waiting, due }: { tips: readonly Tip[]; waiting: number; due: number }): ReadyRow[] {
  const rows: ReadyRow[] = [];
  const fresh = orderTips(tips.filter(isNewAnswer));
  if (fresh.length === 1) rows.push({ key: 'tips', text: `Answer on ${tipName(fresh[0]!)}`, note: 'New', tipKey: fresh[0]!.key });
  else if (fresh.length) rows.push({ key: 'tips', text: `Answers on ${fresh.length} of your tips`, note: 'New' });
  if (waiting > 0) rows.push({ key: 'waiting', text: `${waiting} earlier ${waiting === 1 ? 'pick' : 'picks'} to decide on`, note: walkMinutes(waiting).replace('about ', '') });
  if (due > 0) rows.push({ key: 'lookback', text: `${due} ${due === 1 ? 'call' : 'calls'} to look back on`, note: `${Math.min(due, ROUND_SIZE)} min` });
  return rows;
}
