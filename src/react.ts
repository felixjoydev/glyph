/**
 * Letterface React wrapper — the `./react` subpath.
 *
 * A server-safe static `<Letterface>` and a `<LetterfaceProvider>` default (U6), plus the
 * opt-in `"use client"` `<AnimatedLetterface>` (U8/U9). Everything builds on the
 * framework-agnostic core (`.`); React and motion never leak back into it.
 */

// Static wrapper + provider (U6)
export { Letterface } from './react/Letterface'
export type { LetterfaceProps } from './react/Letterface'
export { LetterfaceAvatar } from './react/LetterfaceAvatar'
export type { LetterfaceAvatarProps } from './react/LetterfaceAvatar'
export { LetterfaceProvider, useLetterfaceDefaults, LETTERFACE_DEFAULTS } from './react/LetterfaceProvider'
export type { LetterfaceProviderProps, LetterfaceDefaults, LetterfaceMode } from './react/LetterfaceProvider'

// Animated layer (U8/U9)
export { AnimatedLetterface } from './react/AnimatedLetterface'
export type { AnimatedLetterfaceProps } from './react/AnimatedLetterface'
export { resolveMotion, usePrefersReducedMotion, useLetterfaceMotion } from './react/useLetterfaceMotion'
export type { LetterfaceContextMode, EffectiveMotion, LetterfaceMotion } from './react/useLetterfaceMotion'
// Goo-morph internals (buildGooFilter, GOO_* timings) stay module-private; they
// are implementation details of <AnimatedLetterface>, not public API.
