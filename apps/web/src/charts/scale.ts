/** Nice-ish y-axis domain including zero when values cross it. */
export function domain(values: number[], includeZero = false): [number, number] {
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (includeZero || min < 0) { min = Math.min(min, 0); max = Math.max(max, 0); }
  if (min === max) { max += 1; min -= includeZero ? 0 : 1; }
  const pad = (max - min) * 0.08;
  return [min < 0 || !includeZero ? min - pad : min, max + pad];
}

export const linear = ([d0, d1]: [number, number], [r0, r1]: [number, number]) =>
  (v: number) => r0 + ((v - d0) / (d1 - d0)) * (r1 - r0);

/** Smooth path through points without overshoot (monotone cubic, Fritsch–Carlson). */
export function smoothPath(pts: [number, number][]): string {
  const n = pts.length;
  if (n < 2) return '';
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const d: number[] = [];
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1]! - ys[i]!) / (xs[i + 1]! - xs[i]! || 1));
  const m: number[] = [d[0]!];
  for (let i = 1; i < n - 1; i++) m.push(d[i - 1]! * d[i]! <= 0 ? 0 : (d[i - 1]! + d[i]!) / 2);
  m.push(d[n - 2]!);
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
    const a = m[i]! / d[i]!, b = m[i + 1]! / d[i]!, h = a * a + b * b;
    if (h > 9) { const t = 3 / Math.sqrt(h); m[i] = t * a * d[i]!; m[i + 1] = t * b * d[i]!; }
  }
  let path = `M${xs[0]},${ys[0]}`;
  for (let i = 0; i < n - 1; i++) {
    const dx = (xs[i + 1]! - xs[i]!) / 3;
    path += ` C${xs[i]! + dx},${ys[i]! + m[i]! * dx} ${xs[i + 1]! - dx},${ys[i + 1]! - m[i + 1]! * dx} ${xs[i + 1]},${ys[i + 1]}`;
  }
  return path;
}

/** Show at most `max` evenly spaced labels. */
export const tickIndexes = (n: number, max = 5) => {
  if (n <= max) return [...Array(n).keys()];
  const step = (n - 1) / (max - 1);
  return [...Array(max).keys()].map((i) => Math.round(i * step));
};
