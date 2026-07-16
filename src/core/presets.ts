/**
 * Ready-made brand palettes for the `colors` option — so consumers get tasteful,
 * on-brand avatars without designing a palette. Only the HUE of each color is
 * used (the engine keeps its own tuned lightness/saturation + legible mark), so
 * these are effectively curated hue families.
 */

/** Named preset palettes. Pass one to `colors`, e.g. `colors={PRESET_PALETTES.ocean}`. */
export const PRESET_PALETTES = {
  /** Warm coral, rose, amber, gold. */
  sunset: ['#ff8a5c', '#ff5f6d', '#ffc371', '#f9739e'],
  /** Cool blues, cyan, teal. */
  ocean: ['#38b6ff', '#2a9df4', '#12c2e9', '#4facfe'],
  /** Fresh greens, mint, lime, teal. */
  forest: ['#43cea2', '#2ecc71', '#a8e063', '#11998e'],
  /** Vivid magenta, violet, pink, red. */
  berry: ['#c471ed', '#f64f59', '#e14eca', '#8e2de2'],
  /** A balanced multi-hue candy mix. */
  candy: ['#ff5fa2', '#6ea8ff', '#42cba9', '#ffc15e', '#b06ef0'],
} as const

/** The name of a built-in preset palette. */
export type PresetPaletteName = keyof typeof PRESET_PALETTES
