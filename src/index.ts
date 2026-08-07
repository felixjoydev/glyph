/**
 * Letterface core — the zero-dependency public API (`.` subpath).
 *
 * This entry never imports React, motion, culori, or any native module: it is
 * the framework-agnostic render core. The React wrapper (`./react`) and CLI
 * (`./cli`) build on top of it.
 *
 * Surface: the identity engine (`deriveLetterface`), the palette engine
 * (`buildPalette`), geometry + compositing (`composeLetterface`), and the render
 * entry points (`renderLetterfaceSvg` / `renderLetterface`) — plus the shared types and
 * the versioned mapping (`MAPPING_VERSION`).
 */

// Identity engine (U2)
export { deriveLetterface, normalizeSeed } from './core/seed'
export {
  MAPPING_VERSION,
  isSupportedVersion,
  eyeVariants,
  supportedLetters,
} from './core/version'
export type { VersionTable } from './core/version'
export type { LetterfaceDescriptor, GradientParams, MappingVersion, Shape } from './core/types'

// Palette engine (U3)
export { buildPalette, LEGIBILITY_FLOOR_LC } from './core/palette'
export type {
  Palette,
  PaletteStop,
  LinearWash,
  RadialFlare,
  OutlineTreatment,
  ColorOptions,
} from './core/palette'
export { PRESET_PALETTES } from './core/presets'
export type { PresetPaletteName } from './core/presets'

// Geometry & compositing (U4)
export { composeLetterface } from './core/compose'
export type { LetterfaceScene, SceneMark, SceneEyes, ComposeOptions } from './core/compose'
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
export { renderLetterfaceSvg, renderLetterface, renderScene, serializeLetterface, letterfaceDataUri } from './core/render'
export type { RenderOptions, RenderedLetterface } from './core/render'
