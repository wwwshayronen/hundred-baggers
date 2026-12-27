import type { Report } from '@hb/shared';
import { MoneyLine } from './MoneyNote.tsx';
import { Icon, type IconName } from '../../ui/Icon.tsx';
import { Worded, useMarked } from '../../ui/PlainWords.tsx';

function Block({ title, hint, items, tone, icon, spot }: { title: string; hint: string; items: string[]; tone: 'good' | 'bad' | 'ok'; icon: IconName; spot?: string }) {
  const marked = useMarked(items);
  return (
    <section className="card rise" data-spot={spot}>
      <h3 className="title-m">{title}</h3>
      <p className="muted" style={{ fontSize: 13, marginBottom: 8 }}>{hint}</p>
      {items.map((t, i) => (
        <div key={i} className="check" data-spot={spot ? `${spot}-${i}` : undefined}>
          <span className="check-icon" style={{ background: `var(--${tone}-soft)`, color: `var(--${tone})` }}><Icon name={icon} size={15} strokeWidth={2.2} /></span>
          <p><Worded text={t} segs={marked?.[i]} /></p>
        </div>
      ))}
    </section>
  );
}

export function RisksTab({ report }: { report: Report }) {
  return (
    <>
      <MoneyLine report={report} texts={[...report.bull, ...report.bear, ...report.mustGoRight, ...report.killSwitches]} />
      <Block title="Why it could work" hint="The bull case" items={report.bull} tone="good" icon="check" spot="bull" />
      <Block title="Why it could fail" hint="The bear case — read this twice" items={report.bear} tone="bad" icon="x" spot="bear" />
      <Block title="What must go right" hint="If these don’t happen, 100× won’t either" items={report.mustGoRight} tone="ok" icon="question" spot="must" />
      <Block title="Sell signals" hint="Decide now what would make you sell — before emotions kick in" items={report.killSwitches} tone="bad" icon="bell" spot="kill" />
    </>
  );
}
