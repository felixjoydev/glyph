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

// Geometry & compositing (U4)
export { composeGlyph } from './core/compose'
export type { GlyphScene, SceneMark, SceneEyes, ComposeOptions } from './core/compose'
export {
  CANONICAL_SIZE,
  SAFE_RADIUS,
  CONTENT_RADIUS,
  GOO_HEADROOM,
  shapeClip,
  safeZone,
} from './core/geometry'
export { LETTERFORM_KEYS } from './assets/letterforms'

// Static renderer (U5) — the primary render entry point
export { renderGlyphSvg, renderGlyph, renderScene, serializeGlyph } from './core/render'
export type { RenderOptions, RenderedGlyph } from './core/render'

/** Package identity, surfaced for debugging and version pinning. */
export const GLYPH_PACKAGE_NAME = 'glyph'
