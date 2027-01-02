import { useEffect, useMemo, useRef, useState } from 'react';
import { invalidate } from '../../api/index.ts';
import type { TodayData } from '../../api/types.ts';
import { isOnline } from '../../lib/online.ts';
import { todayState, type DayState } from '../../lib/todayState.ts';

const MINUTE = 6e4;
/** While today's research hasn't come, look for it this often (only with the app on screen). */
const CHECK_EVERY = 5 * MINUTE;

/**
 * What kind of day Today is showing. An installed app can stay open overnight, so the clock keeps moving here: the
 * heading turns into "Yesterday's pick" by itself, and new research is fetched when you come back to the app.
 */
export function useDay(data: TodayData | undefined): DayState | null {
  const [now, setNow] = useState(() => new Date());
  const day = useMemo(() => (data ? todayState({
    hasPick: !!data.report, pickId: data.report?.id, date: data.date, diveIds: data.diveIds, deepDives: data.deepDives,
  }, now, Intl.DateTimeFormat().resolvedOptions().timeZone) : null), [data, now]);

  const checked = useRef(Date.now());
  const waiting = !!day && !day.fresh;
  useEffect(() => {
    const tick = () => { if (document.visibilityState === 'visible') setNow(new Date()); };
    const timer = setInterval(tick, MINUTE);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', tick); };
  }, []);
  useEffect(() => {
    if (!waiting || !isOnline() || Date.now() - checked.current < CHECK_EVERY) return;
    checked.current = Date.now();
    invalidate('today', 'reports');
  }, [waiting, now]);
  return day;
}
