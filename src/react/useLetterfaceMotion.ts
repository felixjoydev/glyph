/**
 * Motion resolution (U8) — reduced-motion detection + mode precedence.
 *
 * `usePrefersReducedMotion` is a `useSyncExternalStore` over the reduced-motion
 * media query whose SERVER snapshot is `true` (reduced): SSR and the first client
 * render are static, so motion-sensitive viewers never get a flash of motion, and
 * a runtime reduced-motion flip re-renders to the canonical static frame. CSS
 * `@media` gates the CSS animations for a correct first paint; this hook halts
 * them structurally by rendering the static frame instead (bypass, not freeze).
 */

import { useSyncExternalStore } from 'react'
import { useLetterfaceDefaults, type LetterfaceMode } from './LetterfaceProvider'

/** Context placement: solo animates (on interaction), list stays static (R13). */
export type LetterfaceContextMode = 'solo' | 'list'

/** The resolved behavior: static, always-on ambient, or interaction-gated. */
export type EffectiveMotion = 'static' | 'ambient' | 'interactive'

const REDUCE_QUERY = '(prefers-reduced-motion: reduce)'

function subscribe(callback: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return () => {}
  const mq = window.matchMedia(REDUCE_QUERY)
  mq.addEventListener('change', callback)
  return () => mq.removeEventListener('change', callback)
}

function getSnapshot(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true
  return window.matchMedia(REDUCE_QUERY).matches
}

/** Server (and pre-hydration) default: reduced, so first paint is always static. */
function getServerSnapshot(): boolean {
  return true
}

/** Subscribe to the viewer's reduced-motion preference (SSR-safe). */
export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}

/**
 * Resolve the effective motion by precedence (pure — the unit under test):
 * reduced-motion > per-instance mode > solo/list context > provider default.
 */
export function resolveMotion(
  prefersReduced: boolean,
  mode: LetterfaceMode | undefined,
  context: LetterfaceContextMode | undefined,
  providerMode: LetterfaceMode,
): EffectiveMotion {
  if (prefersReduced) return 'static'
  if (mode === 'static') return 'static'
  if (mode === 'animated') return 'ambient'
  if (context === 'solo') return 'interactive'
  if (context === 'list') return 'static'
  return providerMode === 'animated' ? 'ambient' : 'static'
}

/** The resolved motion for an instance. */
export interface LetterfaceMotion {
  readonly effective: EffectiveMotion
  readonly prefersReducedMotion: boolean
}

/** Resolve an instance's effective motion from its props + the provider default. */
export function useLetterfaceMotion(opts: { mode?: LetterfaceMode; context?: LetterfaceContextMode }): LetterfaceMotion {
  const prefersReducedMotion = usePrefersReducedMotion()
  const defaults = useLetterfaceDefaults()
  return {
    effective: resolveMotion(prefersReducedMotion, opts.mode, opts.context, defaults.mode),
    prefersReducedMotion,
  }
}
