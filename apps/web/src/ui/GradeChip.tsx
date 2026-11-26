import type { CheckStatus, Grade } from '@hb/shared';
import { gradeLabel } from '../lib/format.ts';
import { Icon } from './Icon.tsx';

export function GradeChip({ grade, text }: { grade: Grade; text?: string }) {
  return <span className={`chip ${grade}`}><span className="dot" />{text ?? gradeLabel[grade]}</span>;
}

const STATUS = {
  pass: { grade: 'good', icon: 'check', label: 'Yes' },
  fail: { grade: 'bad', icon: 'x', label: 'No' },
  unclear: { grade: 'ok', icon: 'question', label: 'Unclear' },
} as const;

export function StatusIcon({ status }: { status: CheckStatus }) {
  const s = STATUS[status];
  return (
    <span className="check-icon" style={{ background: `var(--${s.grade}-soft)`, color: `var(--${s.grade})` }} role="img" aria-label={s.label}>
      <Icon name={s.icon} size={16} strokeWidth={2.4} />
    </span>
  );
}
