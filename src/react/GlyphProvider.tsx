'use client'

/**
 * App-wide Glyph defaults (U6): a context that supplies a default `shape` and
 * `mode`, which individual instances inherit and can override. Nested providers
 * merge with their parent.
 *
 * The `mode` default is the groundwork for the animated layer's mode precedence
 * (U8): reduced-motion > per-instance mode > solo/list context > this default.
 * Requires `"use client"` because React context Providers are a client feature.
 */

import { createContext, useContext, useMemo, type Context, type ReactNode } from 'react'
import type { Shape } from '../core/types'

/** Whether an avatar renders static or animated. */
export type GlyphMode = 'static' | 'animated'

/** The app-wide defaults an instance inherits. */
export interface GlyphDefaults {
  readonly shape: Shape
  readonly mode: GlyphMode
}

const DEFAULTS: GlyphDefaults = { shape: 'squircle', mode: 'static' }

const GlyphContext: Context<GlyphDefaults> = createContext<GlyphDefaults>(DEFAULTS)

/** Props for {@link GlyphProvider}. */
export interface GlyphProviderProps {
  /** Default frame shape for descendant glyphs. */
  readonly shape?: Shape
  /** Default render mode for descendant glyphs (consumed by the animated layer). */
  readonly mode?: GlyphMode
  readonly children?: ReactNode
}

/** Provide app-wide Glyph defaults to a subtree; merges with any parent provider. */
export function GlyphProvider({ shape, mode, children }: GlyphProviderProps): ReactNode {
  const parent = useContext(GlyphContext)
  const value = useMemo<GlyphDefaults>(
    () => ({ shape: shape ?? parent.shape, mode: mode ?? parent.mode }),
    [shape, mode, parent.shape, parent.mode],
  )
  return <GlyphContext.Provider value={value}>{children}</GlyphContext.Provider>
}

/** Read the effective app-wide Glyph defaults (falls back to built-in defaults). */
export function useGlyphDefaults(): GlyphDefaults {
  return useContext(GlyphContext)
}

export { GlyphContext, DEFAULTS as GLYPH_DEFAULTS }
