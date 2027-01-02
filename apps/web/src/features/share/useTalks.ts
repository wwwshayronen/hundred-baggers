import { useMemo } from 'react';
import { api, invalidate, useResource } from '../../api/index.ts';
import { cleanTalkBook, type Talk, type TalkBook } from '../../lib/talks.ts';

/** Second opinions on every stock, from the account (shared, cached). Undefined until loaded — then nothing is shown. */
export function useTalks(): TalkBook | undefined {
  const { data } = useResource('talks', api.talks);
  return useMemo(() => (data ? cleanTalkBook(data) : undefined), [data]);
}

type Stock = { id: string; ticker: string };

/** You sent the take: remember to ask what they said (null: stop asking). */
export async function setAsked(stock: Stock, at: string | null) {
  await api.setTalkAsked(stock.id, stock.ticker, at);
  invalidate('talks');
}

/** Save (or change) an answer; it also ends the wait for one. */
export async function saveTalk(stock: Stock, talk: Talk) {
  await api.saveTalk(stock.id, stock.ticker, talk);
  invalidate('talks');
}

export async function removeTalk(stock: Stock, talkId: string) {
  await api.removeTalk(stock.id, talkId);
  invalidate('talks');
}
