import type { Trait, TraitHas } from '../../lib/findTraits.ts';
import { Icon } from '../../ui/Icon.tsx';

const MARK: Record<TraitHas, { icon: 'check' | 'x' | 'question'; tone: string }> = {
  yes: { icon: 'check', tone: 'good' }, maybe: { icon: 'question', tone: 'ok' }, no: { icon: 'x', tone: 'bad' }, unknown: { icon: 'question', tone: 'faint' },
};

/** ✓ / ? / ✕ per trait — visual only; pair it with a sentence for screen readers. */
export function TraitMarks({ has }: { has: { trait: Trait; has: TraitHas }[] }) {
  return (
    <span className="find-marks" aria-hidden="true">
      {has.map((h) => (
        <span key={h.trait.id} className={`find-mark tone-${MARK[h.has].tone}`}>
          {MARK[h.has].icon === 'question' ? <span className="find-mark-q">?</span> : <Icon name={MARK[h.has].icon} size={12} />}
          <span>{h.trait.label}{h.has !== 'yes' && <span className="find-mark-word"> · {h.trait.words[h.has]}</span>}</span>
        </span>
      ))}
    </span>
  );
}
