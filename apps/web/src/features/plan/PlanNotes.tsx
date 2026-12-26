import { href } from '../../app/router.ts';
import { addPlanNote, needMoneyNote } from '../../lib/moneyPlan.ts';
import { Icon } from '../../ui/Icon.tsx';
import { useMoneyPlan } from './planStore.ts';

/** "How much?" in the Add sheet: your own plan's amount for this stock (or an invite to make a plan). Never blocks. */
export function AddPlanLine({ ticker, owned, replacing }: { ticker: string; owned: number; replacing?: string | null }) {
  const plan = useMoneyPlan();
  const note = addPlanNote(plan, { ticker, owned, replacing });
  return (
    <a className={`plan-line plan-add tone-${note.tone}`} href={href({ name: 'plan' })}
      aria-label={`${note.title}. ${note.body} ${note.kind === 'none' ? 'Opens the money plan.' : 'Review or edit your plan.'}`}>
      <Icon name={note.tone === 'ok' ? 'info' : 'shield'} size={20} />
      <span style={{ flex: 1, minWidth: 0 }}>
        <b className="num">{note.title}</b>
        <span className="faint">{note.body}</span>
      </span>
      <Icon name="chevron" size={16} />
    </a>
  );
}

/** Sell check, "I need the money": what you told your plan about your safety cushion. Nothing without a plan. */
export function NeedMoneyNote() {
  const note = needMoneyNote(useMoneyPlan());
  if (!note) return null;
  return (
    <p className={`plan-note tone-${note.tone}`}>
      <Icon name={note.tone === 'ok' ? 'info' : 'shield'} size={16} />
      <span>{note.text}</span>
    </p>
  );
}
