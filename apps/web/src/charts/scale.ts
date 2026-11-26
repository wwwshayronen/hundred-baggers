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

/** Smooth path through points (monotone-ish cubic). */
export function smoothPath(pts: [number, number][]): string {
  if (pts.length < 2) return '';
  let d = `M${pts[0]![0]},${pts[0]![1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1]!;
    const [x1, y1] = pts[i]!;
    const cx = (x0 + x1) / 2;
    d += ` C${cx},${y0} ${cx},${y1} ${x1},${y1}`;
  }
  return d;
}

/** Show at most `max` evenly spaced labels. */
export const tickIndexes = (n: number, max = 5) => {
  if (n <= max) return [...Array(n).keys()];
  const step = (n - 1) / (max - 1);
  return [...Array(max).keys()].map((i) => Math.round(i * step));
};
