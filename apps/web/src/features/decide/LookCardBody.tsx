import { href } from '../../app/router.ts';
import type { LookCard } from '../../lib/secondLook.ts';
import { Icon } from '../../ui/Icon.tsx';

/** What a look card says: plain lines, points from the research, and where to find out. Its title is up to the screen. */
export function LookCardBody({ card: c, onLeave }: { card: Omit<LookCard, 'kind'>; onLeave?: () => void }) {
  return (
    <>
      {c.lines.map((l) => <p key={l}>{l}</p>)}
      {c.points?.map((g) => <div key={g.label}><div className="check-kind">{g.label}</div><ul>{g.items.map((x) => <li key={x}>{x}</li>)}</ul></div>)}
      {c.link && ('url' in c.link
        ? <a className="check-look" href={c.link.url} target="_blank" rel="noopener noreferrer">{c.link.label} <Icon name="external" size={14} /><span className="sr-only"> (opens a web search)</span></a>
        : <a className="check-look" href={href(c.link.to)} onClick={onLeave}>{c.link.label} <Icon name="chevron" size={14} /></a>)}
    </>
  );
}
