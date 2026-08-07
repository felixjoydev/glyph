'use client'

/**
 * App-wide Letterface defaults (U6): a context that supplies a default `shape` and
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
export type LetterfaceMode = 'static' | 'animated'

/** The app-wide defaults an instance inherits. */
export interface LetterfaceDefaults {
  readonly shape: Shape
  readonly mode: LetterfaceMode
  /** App-wide brand palette (site-wide theming); instances can still override. */
  readonly colors?: readonly string[]
  /** App-wide brand hue lock (0..360). Overrides `colors`. */
  readonly hue?: number
}

const DEFAULTS: LetterfaceDefaults = { shape: 'squircle', mode: 'static' }

const LetterfaceContext: Context<LetterfaceDefaults> = createContext<LetterfaceDefaults>(DEFAULTS)

/** Props for {@link LetterfaceProvider}. */
export interface LetterfaceProviderProps {
  /** Default frame shape for descendant letterfaces. */
  readonly shape?: Shape
  /** Default render mode for descendant letterfaces (consumed by the animated layer). */
  readonly mode?: LetterfaceMode
  /** App-wide brand palette applied to every descendant avatar (site-wide theming). */
  readonly colors?: readonly string[]
  /** App-wide brand hue lock (0..360) for every descendant. Overrides `colors`. */
  readonly hue?: number
  readonly children?: ReactNode
}

/** Provide app-wide Letterface defaults to a subtree; merges with any parent provider. */
export function LetterfaceProvider({ shape, mode, colors, hue, children }: LetterfaceProviderProps): ReactNode {
  const parent = useContext(LetterfaceContext)
  const value = useMemo<LetterfaceDefaults>(
    () => ({
      shape: shape ?? parent.shape,
      mode: mode ?? parent.mode,
      colors: colors ?? parent.colors,
      hue: hue ?? parent.hue,
    }),
    [shape, mode, colors, hue, parent.shape, parent.mode, parent.colors, parent.hue],
  )
  return <LetterfaceContext.Provider value={value}>{children}</LetterfaceContext.Provider>
}

/** Read the effective app-wide Letterface defaults (falls back to built-in defaults). */
export function useLetterfaceDefaults(): LetterfaceDefaults {
  return useContext(LetterfaceContext)
}

export { DEFAULTS as LETTERFACE_DEFAULTS }
