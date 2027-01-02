/** "What they do" — the company in everyday words, shown under its name. */
export function WhatTheyDo({ text, spot }: { text?: string; spot?: string }) {
  if (!text) return null;
  return (
    <div className="card tight" data-spot={spot} style={{ background: 'var(--surface-2)', borderColor: 'transparent' }}>
      <div className="eyebrow" style={{ marginBottom: 4 }}>What they do</div>
      <p style={{ fontSize: 15 }}>{text}</p>
    </div>
  );
}
