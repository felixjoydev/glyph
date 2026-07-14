/**
 * Glyph core — the zero-dependency public API (`.` subpath).
 *
 * This entry never imports React, motion, culori, or any native module: it is
 * the framework-agnostic render core. The React wrapper (`./react`) and CLI
 * (`./cli`) build on top of it.
 *
 * Landing unit-by-unit:
 *   U2 -> identity engine (deriveGlyph, MAPPING_VERSION, types)   [done]
 *   U3 -> palette engine
 *   U4 -> geometry + compose
 *   U5 -> renderGlyphSvg (the public render entry point)
 */

// Identity engine (U2)
export { deriveGlyph, normalizeSeed } from './core/seed'
export {
  MAPPING_VERSION,
  isSupportedVersion,
  eyeVariants,
  supportedLetters,
} from './core/version'
export type { VersionTable } from './core/version'
export type { GlyphDescriptor, GradientParams, MappingVersion, Shape } from './core/types'

// Palette engine (U3)
export { buildPalette, LEGIBILITY_FLOOR_LC } from './core/palette'
export type {
  Palette,
  PaletteStop,
  LinearWash,
  RadialFlare,
  OutlineTreatment,
} from './core/palette'

/** Package identity, surfaced for debugging and version pinning. */
export const GLYPH_PACKAGE_NAME = 'glyph'
