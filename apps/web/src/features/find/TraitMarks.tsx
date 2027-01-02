import type { Trait, TraitHas } from '../../lib/findTraits.ts';
import { Icon } from '../../ui/Icon.tsx';

const MARK: Record<TraitHas, { icon: 'check' | 'x' | 'question'; tone: string }> = {
  yes: { icon: 'check', tone: 'good' }, maybe: { icon: 'question', tone: 'ok' }, no: { icon: 'x', tone: 'bad' }, unknown: { icon: 'question', tone: 'faint' },
};

/** One ✓ / ? / ✕ mark with its words — visual only. */
export function TraitMark({ has, label, word }: { has: TraitHas; label: string; word?: string }) {
  return (
    <span className={`find-mark tone-${MARK[has].tone}`}>
      {MARK[has].icon === 'question' ? <span className="find-mark-q">?</span> : <Icon name={MARK[has].icon} size={12} />}
      <span>{label}{word && <span className="find-mark-word"> · {word}</span>}</span>
    </span>
  );
}

/** ✓ / ? / ✕ per trait — visual only; pair it with a sentence for screen readers. */
export function TraitMarks({ has }: { has: { trait: Trait; has: TraitHas }[] }) {
  return (
    <span className="find-marks" aria-hidden="true">
      {has.map((h) => <TraitMark key={h.trait.id} has={h.has} label={h.trait.label} word={h.has === 'yes' ? undefined : h.trait.words[h.has]} />)}
    </span>
  );
}
