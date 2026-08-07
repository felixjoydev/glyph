/**
 * Deterministic identity engine (U2) — the heart of Letterface's determinism.
 *
 * Pipeline: normalize (trim → NFC → case-fold) → FNV-1a hash → mulberry32 PRNG
 * → draw the eye lane, then the gradient lanes, in a fixed order. The letter is
 * the seed's first Latin initial (not PRNG-drawn). This decorrelates
 * near-identical seeds far better than slicing bits of one weak hash, and needs
 * zero dependencies / no native module.
 */

import type { LetterfaceDescriptor, GradientParams, MappingVersion } from './types'
import { MAPPING_VERSION, getVersionTable, type VersionTable } from './version'

const encoder = new TextEncoder()

/**
 * A reserved seed for the neutral placeholder. Null-delimited so no ordinary
 * normalized seed collides with it; gives the placeholder a real-looking but
 * frozen eye + gradient (AE7: fixed letterface, gradient, eyes).
 *
 * The opaque token keeps its legacy bytes on purpose: it is an internal hash
 * input that never surfaces to callers, and its exact value freezes the neutral
 * placeholder's identity. Renaming it would silently repaint the placeholder for
 * every letterless/non-Latin seed, so the rebrand leaves this sentinel fixed.
 */
const PLACEHOLDER_SEED = '\u0000glyph\u0000placeholder\u0000'

/**
 * Normalize a raw seed to a stable form: trim, Unicode NFC, locale-independent
 * case-fold. Null/undefined/empty/whitespace-only collapse to `''`.
 */
export function normalizeSeed(seed: string | null | undefined): string {
  if (seed === null || seed === undefined) return ''
  // toLowerCase() (not toLocaleLowerCase) is locale-independent → deterministic.
  return seed.trim().normalize('NFC').toLowerCase()
}

/**
 * Stroked / ligature Latin letters that NFD does not decompose to a base +
 * combining mark. Keys are lowercase (normalization case-folds first).
 */
const LATIN_STROKE_FOLD: Readonly<Record<string, string>> = {
  ł: 'l',
  ø: 'o',
  đ: 'd',
  ð: 'd',
  æ: 'a',
  œ: 'o',
  ħ: 'h',
  ŧ: 't',
  ı: 'i',
  ß: 's',
  þ: 't',
}

/**
 * Fold a single already-lowercased character to its base a–z letter: NFD-
 * decompose and strip combining marks (é→e, ñ→n, á→a), then map the common
 * stroked/ligature Latin letters NFD leaves intact (ł→l, ø→o, đ→d, æ→a, ħ→h).
 * Returns the base character, or the original if it does not reduce to ASCII.
 */
function foldToBase(char: string): string {
  const stripped = char.normalize('NFD').replace(/\p{M}/gu, '')
  const base = (stripped.length > 0 ? stripped[0]! : char).toLowerCase()
  return LATIN_STROKE_FOLD[base] ?? base
}

/**
 * The seed's letterform key: the first Latin letter (diacritics folded) as a
 * lowercase a–z key supported by the version, or `null` when the seed has no
 * usable Latin initial (letterless or non-Latin — out of v1 scope → placeholder).
 */
export function firstLetterKey(normalized: string, version: MappingVersion): string | null {
  const supported = new Set(getVersionTable(version).letters)
  for (const codePoint of normalized) {
    if (!/\p{L}/u.test(codePoint)) continue
    const base = foldToBase(codePoint).toLowerCase()
    return supported.has(base) ? base : null
  }
  return null
}

/**
 * FNV-1a, 32-bit, over UTF-8 bytes. Deterministic across JS engines and arches
 * (no floating point, `Math.imul` for exact 32-bit multiply). Returns an
 * unsigned 32-bit integer.
 */
export function fnv1a32(bytes: Uint8Array): number {
  let hash = 0x811c9dc5 // 2166136261, FNV offset basis
  for (let i = 0; i < bytes.length; i++) {
    hash ^= bytes[i]!
    hash = Math.imul(hash, 0x01000193) // 16777619, FNV prime
  }
  return hash >>> 0
}

/**
 * mulberry32 PRNG (bryc). Seeded by a 32-bit int; returns a function producing
 * a deterministic stream of floats in [0, 1). Chosen for a good distribution
 * from a single 32-bit seed with no dependencies.
 */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return function next(): number {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Draw the eye lane then the six gradient lanes, in the frozen order. */
function drawLanes(
  normalized: string,
  table: VersionTable,
): { hash: number; eyeIndex: number; eyeVariant: string; gradient: GradientParams } {
  const hash = fnv1a32(encoder.encode(normalized))
  const rng = mulberry32(hash)

  // Lane 1 — eye variant.
  const eyeIndex = Math.floor(rng() * table.eyes.length)

  // Lanes 2..7 — gradient params, in a fixed order that is part of the freeze.
  const gradient: GradientParams = {
    hue: rng(),
    hueSpread: rng(),
    chroma: rng(),
    lightness: rng(),
    angle: rng(),
    variant: rng(),
  }

  return { hash, eyeIndex, eyeVariant: table.eyes[eyeIndex]!, gradient }
}

/**
 * The frozen neutral placeholder descriptor for a version (R18 / AE7). Gradient
 * is derived from a reserved seed (a real-looking but fixed flare); the eyes are
 * pinned to the first, friendliest resting shape so a nameless record reads as a
 * calm neutral face rather than a hash-picked expression.
 */
function placeholderDescriptor(version: MappingVersion): LetterfaceDescriptor {
  const table = getVersionTable(version)
  const { hash, gradient } = drawLanes(PLACEHOLDER_SEED, table)
  const eyeIndex = 0
  return { version, isPlaceholder: true, letter: null, eyeIndex, eyeVariant: table.eyes[eyeIndex]!, gradient, hash }
}

/**
 * Resolve a raw seed into its deterministic, versioned descriptor — the single
 * identity source consumed by the palette, geometry, and renderer.
 *
 * Total for any seed input: empty/whitespace/null/undefined and letterless or
 * non-Latin seeds resolve to the fixed placeholder rather than throwing (R18).
 * An unknown `version` is a programmer error and does throw.
 */
export function deriveLetterface(
  seed: string | null | undefined,
  version: MappingVersion = MAPPING_VERSION,
): LetterfaceDescriptor {
  const table = getVersionTable(version) // throws early on an unknown version
  const normalized = normalizeSeed(seed)
  if (normalized === '') return placeholderDescriptor(version)

  const letter = firstLetterKey(normalized, version)
  if (letter === null) return placeholderDescriptor(version)

  const { hash, eyeIndex, eyeVariant, gradient } = drawLanes(normalized, table)
  return { version, isPlaceholder: false, letter, eyeIndex, eyeVariant, gradient, hash }
}
