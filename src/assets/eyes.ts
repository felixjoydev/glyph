/**
 * Hand-authored eye shapes (U4) — the "face" layer.
 *
 * Each variant is a generator that returns the SVG fragment for ONE eye centered
 * at the origin, scaled by `s` (the per-eye half-extent from the eye-anchor). The
 * renderer draws two of them, translated to the left/right eye centers, inside a
 * white-filled group. The registry ORDER is frozen in `core/version.ts` — these
 * are the resting/open shapes seed-selected per R5; blink/closed are animation
 * STATES derived by the animated layer (U8/U9), not separate variants here.
 *
 * These are the placeholder eye set the author asked us to create (oval, open,
 * X, arched/closed-happy, …). Real hand-drawn eyes can replace them under the
 * asset contract before the v1 freeze.
 */

import { num } from '../core/format'

/** A generator: eye half-extent `s` → SVG fragment for one eye at the origin. */
export type EyeShape = (s: number) => string

/** Wide open circle. */
const round: EyeShape = (s) => `<circle r="${num(s)}"/>`

/** Taller oval. */
const oval: EyeShape = (s) => `<ellipse rx="${num(s * 0.72)}" ry="${num(s * 1.15)}"/>`

/** Broad, alert. */
const wide: EyeShape = (s) => `<ellipse rx="${num(s * 1.18)}" ry="${num(s * 0.78)}"/>`

/** Small pinpoint. */
const dot: EyeShape = (s) => `<circle r="${num(s * 0.55)}"/>`

/** Half-lidded: a rounded-bottom shape with a flatter top. */
const sleepy: EyeShape = (s) => {
  const a = s
  const b = s * 0.72
  const t = s * 0.18
  return `<path d="M${num(-a)} ${num(-t)}Q${num(-a)} ${num(b)} 0 ${num(b)}Q${num(a)} ${num(b)} ${num(a)} ${num(-t)}Z"/>`
}

/** Upward happy arc (^ ^): a thin crescent opening downward. */
const arched: EyeShape = (s) => {
  const a = s * 1.05
  const b = s * 0.72
  const q = s * 0.2
  const th = s * 0.52
  return `<path d="M${num(-a)} ${num(q)}Q0 ${num(-b)} ${num(a)} ${num(q)}Q0 ${num(-b + th)} ${num(-a)} ${num(q)}Z"/>`
}

/** Hollow donut: outer circle with an inner cut-out (evenodd). */
const ring: EyeShape = (s) => {
  const o = s
  const i = s * 0.46
  return (
    `<path fill-rule="evenodd" d="` +
    `M${num(-o)} 0A${num(o)} ${num(o)} 0 1 0 ${num(o)} 0A${num(o)} ${num(o)} 0 1 0 ${num(-o)} 0Z` +
    `M${num(-i)} 0A${num(i)} ${num(i)} 0 1 1 ${num(i)} 0A${num(i)} ${num(i)} 0 1 1 ${num(-i)} 0Z"/>`
  )
}

/** X eyes: two crossed rounded bars. */
const cross: EyeShape = (s) => {
  const l = s * 1.15
  const w = s * 0.34
  const rx = w * 0.6
  const bar = `<rect x="${num(-w)}" y="${num(-l)}" width="${num(2 * w)}" height="${num(2 * l)}" rx="${num(rx)}"`
  return `${bar} transform="rotate(45)"/>${bar} transform="rotate(-45)"/>`
}

/** The v1 eye shape registry. Keys MUST match core/version.ts eye ids and order. */
export const EYE_SHAPES: Readonly<Record<string, EyeShape>> = {
  round,
  oval,
  wide,
  dot,
  sleepy,
  arched,
  ring,
  cross,
}

/** Render one eye fragment for a variant at scale `s`, falling back to `round`. */
export function renderEyeShape(variant: string, s: number): string {
  const shape = EYE_SHAPES[variant] ?? round
  return shape(s)
}
