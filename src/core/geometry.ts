/**
 * Geometry (U4): the canonical tile, safe zones, shape masks, letter placement,
 * and eye-anchor resolution. Pure — coordinates and shape-clip strings only.
 *
 * Everything is authored in a fixed canonical tile so identity is shape- and
 * size-independent (R6/R8): the letter + eyes always live inside a circular safe
 * zone, and the frame shape only changes how much gradient is revealed around
 * them. The renderer (U5) scales the canonical tile to the requested pixel size.
 */

import { num } from './format'
import type { Shape } from './types'
import type { LetterformData } from '../assets/letterforms'

export type { LetterformData }

/** Canonical tile size. All geometry is authored in this coordinate space. */
export const CANONICAL_SIZE = 100
const CENTER = CANONICAL_SIZE / 2

/** Inscribed circle (with padding) — the letter+eyes never clip in a circle (R6). */
export const SAFE_RADIUS = 42
/**
 * The letter + eyes live inside this tighter circle; the ring out to
 * SAFE_RADIUS is headroom reserved for the goo morph's max blur spread (U9), so
 * morphs never clip in circle frames.
 */
export const CONTENT_RADIUS = 37
/** Goo blur headroom (canonical units) between content and safe radii. */
export const GOO_HEADROOM: number = SAFE_RADIUS - CONTENT_RADIUS

// Letter placement box (lower-centered; eyes float in the headroom above).
// Smaller than the eyes' visual weight would suggest so the letter and the
// (now larger) eyes read as a balanced pair, with more milk margin around both.
// LETTER_CENTER_Y is tuned so the eyes+letter cluster is vertically centred in
// the tile (equal top/bottom padding): the cluster's midpoint works out to
// LETTER_CENTER_Y − (EYE_GAP + 2·EYE_SCALE)/2, independent of letter height, so
// setting it to 65 lands that midpoint on the tile centre (50).
const LETTER_MAX_W = 34
const LETTER_MAX_H = 28
const LETTER_CENTER_X = CENTER
const LETTER_CENTER_Y = 65

// Default eye-anchor geometry (used when a letterface carries no author anchor).
// Eyes enlarged to roughly match the letter's weight; gaps widened for air —
// both the space above the letter (EYE_GAP) and between the eyes (spacing).
const EYE_SCALE = 7
const EYE_GAP = 16
const EYE_MIN_SPACING = 26
const EYE_MAX_SPACING = 32

/** A placed axis-aligned box in canonical coordinates. */
export interface PlacedBox {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

/** A letterface placement: a transform to apply to the source path + its placed box. */
export interface Placement {
  readonly scale: number
  readonly transform: string
  readonly bounds: PlacedBox
}

/** Resolved eye-anchor: center between the eyes, their spacing, and per-eye scale. */
export interface EyeAnchor {
  readonly cx: number
  readonly cy: number
  readonly spacing: number
  readonly scale: number
}

function clamp(x: number, lo: number, hi: number): number {
  return x < lo ? lo : x > hi ? hi : x
}

/** The circular safe zone (R6). */
export function safeZone(): { cx: number; cy: number; r: number } {
  return { cx: CENTER, cy: CENTER, r: SAFE_RADIUS }
}

/**
 * Fit a letterface's source bounding box into the canonical letter box (aspect
 * preserved, height-capped for a consistent visual rhythm), returning the
 * transform that places the source path and the resulting placed box.
 */
export function placeLetter(bbox: LetterformData['bbox']): Placement {
  const scale = Math.min(LETTER_MAX_W / bbox.width, LETTER_MAX_H / bbox.height)
  const placedW = bbox.width * scale
  const placedH = bbox.height * scale
  const boxX = LETTER_CENTER_X - placedW / 2
  const boxY = LETTER_CENTER_Y - placedH / 2
  // point -> scale*point + (tx,ty); anchor source bbox top-left to (boxX, boxY).
  const tx = boxX - scale * bbox.x
  const ty = boxY - scale * bbox.y
  return {
    scale,
    transform: `translate(${num(tx)} ${num(ty)}) scale(${num(scale)})`,
    bounds: { x: boxX, y: boxY, width: placedW, height: placedH },
  }
}

/**
 * Resolve the eye-anchor for a placed mark (R20). Uses an author-supplied anchor
 * when present; otherwise floats the eyes in the headroom just above the placed
 * letter, spaced relative to its width.
 */
export function resolveEyeAnchor(placed: PlacedBox, authorAnchor?: EyeAnchor): EyeAnchor {
  if (authorAnchor) return authorAnchor
  const spacing = clamp(placed.width * 0.6, EYE_MIN_SPACING, EYE_MAX_SPACING)
  return {
    cx: placed.x + placed.width / 2,
    cy: placed.y - EYE_GAP - EYE_SCALE,
    spacing,
    scale: EYE_SCALE,
  }
}

/** The two eye centers (left, right) for an anchor. */
export function eyeCenters(anchor: EyeAnchor): [{ x: number; y: number }, { x: number; y: number }] {
  const half = anchor.spacing / 2
  return [
    { x: anchor.cx - half, y: anchor.cy },
    { x: anchor.cx + half, y: anchor.cy },
  ]
}

/**
 * The placeholder mark (R18/AE7): a neutral rounded token where the letter would
 * be. Expressed as a unit shape + transform so the renderer treats it like any
 * other placed mark.
 */
export function placeholderMark(): Placement {
  const r = 11
  // Unit circle-as-path, scaled/translated into the letter box.
  return {
    scale: r,
    transform: `translate(${num(LETTER_CENTER_X)} ${num(LETTER_CENTER_Y)}) scale(${num(r)})`,
    bounds: { x: LETTER_CENTER_X - r, y: LETTER_CENTER_Y - r, width: 2 * r, height: 2 * r },
  }
}

/** Unit circle path (radius 1, centered at origin) — the placeholder mark shape. */
export const UNIT_CIRCLE_PATH = 'M-1 0A1 1 0 1 0 1 0A1 1 0 1 0 -1 0Z'

// --- Frame shapes -----------------------------------------------------------

/** Superellipse (squircle) path across the canonical tile. */
function squirclePath(size: number, exponent: number): string {
  const a = size / 2
  const cx = size / 2
  const cy = size / 2
  const steps = 64
  const p = 2 / exponent
  const pts: string[] = []
  for (let i = 0; i < steps; i++) {
    const t = (i / steps) * 2 * Math.PI
    const ct = Math.cos(t)
    const st = Math.sin(t)
    const x = cx + a * Math.sign(ct) * Math.pow(Math.abs(ct), p)
    const y = cy + a * Math.sign(st) * Math.pow(Math.abs(st), p)
    pts.push(`${num(x)} ${num(y)}`)
  }
  return `M${pts.join('L')}Z`
}

/**
 * The frame-shape geometry as an SVG element string, sized to the tile. Used by
 * the renderer inside a `<clipPath>` so the gradient is revealed in this shape;
 * identity (letter/eyes) is drawn on top and is unaffected (R8).
 */
export function shapeClip(shape: Shape, size: number = CANONICAL_SIZE): string {
  switch (shape) {
    case 'circle':
      return `<circle cx="${num(size / 2)}" cy="${num(size / 2)}" r="${num(size / 2)}"/>`
    case 'square':
      return `<rect width="${num(size)}" height="${num(size)}"/>`
    case 'rounded':
      return `<rect width="${num(size)}" height="${num(size)}" rx="${num(size * 0.22)}"/>`
    case 'squircle':
      return `<path d="${squirclePath(size, 4.5)}"/>`
  }
}
