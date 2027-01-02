import { useMemo } from 'react';
import type { Report } from '@hb/shared';
import { lookedBackText, reviewFor } from '../../lib/lookBack.ts';
import { Icon } from '../../ui/Icon.tsx';
import { useLookBack } from './useLookBack.ts';

/**
 * On a report you've made a call on: when you last looked back at that call, what you answered, and the line you
 * left for future you. Nothing until you've looked back at this exact call.
 */
export function LookedBackNote({ report }: { report: Pick<Report, 'id'> }) {
  const look = useLookBack();
  const r = useMemo(() => {
    const call = look?.calls.find((c) => c.id === report.id);
    return call && look ? reviewFor(look.log, call) : null;
  }, [look, report.id]);
  if (!r) return null;
  return (
    <div className={`looked-back tone-${r.verdict}`}>
      <span className="looked-back-icon" aria-hidden="true"><Icon name="calendar" size={14} strokeWidth={2.2} /></span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <b>{lookedBackText(r)}</b>
        {r.lesson && <span className="looked-back-lesson"><span className="faint">Your note for future you</span>{r.lesson}</span>}
      </span>
    </div>
  );
}
