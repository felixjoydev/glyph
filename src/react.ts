/**
 * Glyph React wrapper — the `./react` subpath.
 *
 * A server-safe static `<Glyph>` and a `<GlyphProvider>` default (U6), plus the
 * opt-in `"use client"` `<AnimatedGlyph>` (U8/U9). Everything builds on the
 * framework-agnostic core (`.`); React and motion never leak back into it.
 */

// Static wrapper + provider (U6)
export { Glyph } from './react/Glyph'
export type { GlyphProps } from './react/Glyph'
export { GlyphAvatar } from './react/GlyphAvatar'
export type { GlyphAvatarProps } from './react/GlyphAvatar'
export { GlyphProvider, useGlyphDefaults, GLYPH_DEFAULTS } from './react/GlyphProvider'
export type { GlyphProviderProps, GlyphDefaults, GlyphMode } from './react/GlyphProvider'

// Animated layer (U8/U9)
export { AnimatedGlyph } from './react/AnimatedGlyph'
export type { AnimatedGlyphProps } from './react/AnimatedGlyph'
export { resolveMotion, usePrefersReducedMotion, useGlyphMotion } from './react/useGlyphMotion'
export type { GlyphContextMode, EffectiveMotion, GlyphMotion } from './react/useGlyphMotion'
// Goo-morph internals (buildGooFilter, GOO_* timings) stay module-private; they
// are implementation details of <AnimatedGlyph>, not public API.
