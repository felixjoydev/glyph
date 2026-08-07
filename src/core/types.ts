/**
 * Shared core types. This module imports nothing — it is the root of the core
 * dependency graph and stays free of React, motion, and native modules.
 */

/** Frame shapes an integrator can choose. Identity is invariant across them. */
export type Shape = 'circle' | 'square' | 'squircle' | 'rounded'

/**
 * The frozen mapping version. Expands to a union (`1 | 2 | …`) as new letter /
 * eye / palette sets ship; existing versions are never changed (R19).
 */
export type MappingVersion = 1

/**
 * Normalized [0, 1) draws that fully parameterize a seed's flare gradient. The
 * identity engine (U2) produces these; the palette engine (U3) interprets them
 * into OKLCH stops. Field order is the PRNG draw order and is part of the freeze.
 */
export interface GradientParams {
  /** Base hue. 0..1 maps to 0..360°. */
  readonly hue: number
  /** Secondary/accent hue offset from the base. */
  readonly hueSpread: number
  /** Chroma (saturation) level of the flare. */
  readonly chroma: number
  /** Base lightness band (kept in the soft/glowing range by U3). */
  readonly lightness: number
  /** Gradient direction. 0..1 maps to 0..360°. */
  readonly angle: number
  /** Selects among flare structure variants. */
  readonly variant: number
}

/**
 * The fully resolved, deterministic identity for a seed — the single source the
 * palette, geometry, and renderer all consume. Pure data; safe to serialize.
 */
export interface LetterfaceDescriptor {
  /** Mapping version this descriptor was resolved against. */
  readonly version: MappingVersion
  /** True when the seed had no usable Latin initial (empty/whitespace/letterless/non-Latin). */
  readonly isPlaceholder: boolean
  /** The lowercase a–z letterform key, or `null` for the neutral placeholder. */
  readonly letter: string | null
  /** Index into the version's eye registry. */
  readonly eyeIndex: number
  /** The resolved eye-variant id (`eyeVariants(version)[eyeIndex]`). */
  readonly eyeVariant: string
  /** The seed's flare gradient parameters. */
  readonly gradient: GradientParams
  /** FNV-1a hash of the normalized seed — reused for stable CLI filenames. */
  readonly hash: number
}
