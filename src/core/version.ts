/**
 * Versioned, append-only mapping registry (R19 / AE8).
 *
 * Each version's tables are **immutable and append-only**: never reorder or
 * remove an entry within a published version, because the index into `eyes` is
 * the seed→eye contract. Growing a set (new eyes, new letters, new palette
 * behavior) ships as a NEW version key, so upgrading Letterface never silently
 * changes an existing avatar. A version-freeze test (U10) enforces this.
 *
 * The v1 baseline is **provisional** until the author's final art lands; the
 * placeholder→real swap is a pre-freeze re-baseline, not a freeze violation.
 */

import type { MappingVersion } from './types'

/** Shape of one version's frozen lookup tables. */
export interface VersionTable {
  /** Supported letterform keys. Membership decides letter vs. placeholder. */
  readonly letters: readonly string[]
  /** Eye-variant registry. Order is the eyeIndex contract — append-only. */
  readonly eyes: readonly string[]
  /** Number of PRNG draws consumed by the gradient lane (freeze-stable). */
  readonly gradientLaneCount: number
}

const A_TO_Z: readonly string[] = Object.freeze(
  Array.from({ length: 26 }, (_, i) => String.fromCharCode(97 + i)),
)

/**
 * v1 eye registry (resting shapes, seed-selected per R5). The animated layer
 * (U8/U9) derives blink/closed states from these; they are not separate ids.
 * ORDER IS FROZEN — new shapes append at the end under a future version.
 */
const V1_EYES: readonly string[] = Object.freeze([
  'round', // wide open circles
  'oval', // taller ovals
  'wide', // broad, alert
  'dot', // small pinpoints
  'sleepy', // half-lidded
  'arched', // bold upward arcs (⌒ ⌒)
  'smile', // happy filled smiles (◡ ◡)
  'cross', // X X
  'keen', // solid domes (◠ ◠) — vertical flip of sleepy
])

/** The immutable per-version tables. Keyed by mapping version number. */
export const VERSION_TABLES: Readonly<Record<number, VersionTable>> = Object.freeze({
  1: Object.freeze({
    letters: A_TO_Z,
    eyes: V1_EYES,
    gradientLaneCount: 6,
  }),
})

/** The latest mapping version — the default for derivation. */
export const MAPPING_VERSION: MappingVersion = 1

/** Whether a numeric version has published tables. */
export function isSupportedVersion(version: number): boolean {
  return Object.prototype.hasOwnProperty.call(VERSION_TABLES, version)
}

/** The published mapping versions, ascending. */
export function supportedVersions(): number[] {
  return Object.keys(VERSION_TABLES)
    .map(Number)
    .sort((a, b) => a - b)
}

/** Fetch a version's frozen tables, or throw a clear error for an unknown one. */
export function getVersionTable(version: MappingVersion): VersionTable {
  const table = VERSION_TABLES[version]
  if (table === undefined) {
    throw new RangeError(
      `letterface: unknown mapping version ${String(version)} (supported: ${Object.keys(VERSION_TABLES).join(', ')})`,
    )
  }
  return table
}

/** The eye-variant registry for a version (index-stable). */
export function eyeVariants(version: MappingVersion): readonly string[] {
  return getVersionTable(version).eyes
}

/** The supported letterform keys for a version. */
export function supportedLetters(version: MappingVersion): readonly string[] {
  return getVersionTable(version).letters
}
