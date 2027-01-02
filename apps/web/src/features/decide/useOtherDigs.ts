import { api, cachedOr, useResource } from '../../api/index.ts';
import type { Others } from '../../lib/digPause.ts';

const load = cachedOr('today', api.today);

/** The other stocks Claude is still digging into for you: new picks stay paused until those are decided too. */
export function useOtherDigs(reportId: string): Others {
  const { data } = useResource('today', load);
  return data?.deepDives.filter((r) => r.status === 'researching' && r.id !== reportId).map((r) => r.ticker);
}
