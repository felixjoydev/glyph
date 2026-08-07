/**
 * Goo filter + morph helpers (U9).
 *
 * The signature letter transition: when the first initial changes, the outgoing
 * and incoming letterfaces render together inside a single gooey (metaball) filter and
 * cross-fade by animating their CHILD transforms — never the blur params
 * themselves (which would be expensive and jank on every frame). Classic goo:
 * `feGaussianBlur` → `feColorMatrix` (alpha threshold) → composite the crisp
 * source back on top; `sRGB` interpolation; a wide filter region.
 *
 * The blur is sized so its spread fits the safe-zone headroom reserved in U4
 * (`GOO_HEADROOM`), so a mid-morph letterface never clips in a circle frame (R6). The
 * alpha multiplier stays ≤ 20 for Safari iOS.
 */

import { num } from '../core/format'
import { GOO_HEADROOM } from '../core/geometry'

/** Gaussian blur stdDeviation (canonical units) — sized to fit goo headroom. */
export const GOO_STD_DEVIATION = 1.6
/** feColorMatrix alpha-row multiplier (metaball threshold). ≤ 20 for Safari iOS. */
export const GOO_ALPHA_MULTIPLIER = 18
/** feColorMatrix alpha-row offset. */
export const GOO_ALPHA_OFFSET = -7
/** Approx. worst-case visible spread of the blur (~3σ), kept within headroom. */
export const GOO_MAX_SPREAD: number = GOO_STD_DEVIATION * 3

/** Letter goo-morph duration (ms). */
export const GOO_MORPH_MS = 440
/** Blink-masked eye-variant swap duration (ms). */
export const GOO_SWAP_MS = 380

// Compile-time-ish guard (also asserted in tests): the goo must fit the headroom
// reserved in geometry so a mid-morph letterface never clips in a circle frame.
if (GOO_MAX_SPREAD > GOO_HEADROOM + 1e-6) {
  // Not thrown in production paths; surfaces in dev if the constants drift.
  // eslint-disable-next-line no-console
  if (typeof console !== 'undefined') console.warn('letterface: GOO_MAX_SPREAD exceeds GOO_HEADROOM')
}

/** The goo filter id for a namespace prefix. */
export function gooFilterId(prefix: string): string {
  return `${prefix}-goo`
}

/** Build the goo `<filter>` markup (fewer than 6 primitives; sRGB interpolation). */
export function buildGooFilter(id: string): string {
  return (
    `<filter id="${id}" x="-60%" y="-60%" width="220%" height="220%" color-interpolation-filters="sRGB">` +
    `<feGaussianBlur in="SourceGraphic" stdDeviation="${num(GOO_STD_DEVIATION)}" result="blur"/>` +
    `<feColorMatrix in="blur" type="matrix" ` +
    `values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 ${GOO_ALPHA_MULTIPLIER} ${GOO_ALPHA_OFFSET}" result="goo"/>` +
    `<feBlend in="SourceGraphic" in2="goo"/>` +
    `</filter>`
  )
}
