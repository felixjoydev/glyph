/**
 * Deterministic number → string formatting for SVG coordinates.
 *
 * Every emitted coordinate goes through `num()` so the SVG string is byte-stable
 * across JS engines: round to 3 decimals (Number→String is spec-defined and
 * engine-independent for these magnitudes) and normalize -0 to 0.
 */
export function num(x: number): string {
  const r = Math.round(x * 1000) / 1000
  return Object.is(r, -0) ? '0' : String(r)
}
