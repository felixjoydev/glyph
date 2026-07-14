/**
 * Glyph core — the zero-dependency public API (`.` subpath).
 *
 * This entry never imports React, motion, culori, or any native module: it is
 * the framework-agnostic render core. The React wrapper (`./react`) and CLI
 * (`./cli`) build on top of it.
 *
 * Real exports land unit-by-unit:
 *   U2 -> identity engine (deriveGlyph, MAPPING_VERSION, types)
 *   U3 -> palette engine
 *   U4 -> geometry + compose
 *   U5 -> renderGlyphSvg (the public entry point)
 */

/** Package identity, surfaced for debugging and version pinning. */
export const GLYPH_PACKAGE_NAME = 'glyph'
