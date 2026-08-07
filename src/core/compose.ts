/**
 * Compositing (U4): assemble a resolved descriptor into a `LetterfaceScene` — the
 * fully placed, shape-independent description of one avatar in canonical
 * coordinates. The renderer (U5) turns a scene into an SVG string; the animated
 * layer wraps the same scene.
 *
 * Identity (mark + eyes + palette) is invariant across shapes; only `shape`
 * (which the renderer uses to clip the gradient) varies (R8).
 */

import type { LetterfaceDescriptor, Shape } from './types'
import type { Palette } from './palette'
import { buildPalette, type ColorOptions, type OutlineTreatment } from './palette'
import {
  CANONICAL_SIZE,
  SAFE_RADIUS,
  UNIT_CIRCLE_PATH,
  eyeCenters,
  placeholderMark,
  placeLetter,
  resolveEyeAnchor,
} from './geometry'
import { LETTERFORMS } from '../assets/letterforms'

/** The placed white mark (letter or placeholder token) in canonical coords. */
export interface SceneMark {
  /** SVG path `d` (a letterform's path, or the unit-circle placeholder). */
  readonly path: string
  /** Transform placing the path into the canonical tile. */
  readonly transform: string
  /** Path fill-rule (letterfaces may self-intersect; even-odd is safe for them). */
  readonly fillRule: 'nonzero' | 'evenodd'
}

/** The placed eyes for a scene. */
export interface SceneEyes {
  readonly variant: string
  readonly scale: number
  readonly centers: readonly [{ readonly x: number; readonly y: number }, { readonly x: number; readonly y: number }]
}

/** A fully placed, shape-independent avatar composition in canonical coords. */
export interface LetterfaceScene {
  readonly canonicalSize: number
  readonly shape: Shape
  readonly isPlaceholder: boolean
  readonly palette: Palette
  readonly mark: SceneMark
  readonly eyes: SceneEyes
  readonly outline: OutlineTreatment | null
  readonly safeRadius: number
  /** Whether to draw the letter/mark. `false` = face-only (gradient + eyes). */
  readonly showInitial: boolean
}

/** Options for composing a scene. */
export interface ComposeOptions extends ColorOptions {
  /** Frame shape (default squircle). Identity is unchanged across shapes. */
  readonly shape?: Shape
  /** Draw the letter/mark. `false` = face-only (gradient + eyes). Default true. */
  readonly showInitial?: boolean
}

const DEFAULT_SHAPE: Shape = 'squircle'

/** Compose a descriptor into a placed, shape-independent scene. */
export function composeLetterface(descriptor: LetterfaceDescriptor, options: ComposeOptions = {}): LetterfaceScene {
  const shape = options.shape ?? DEFAULT_SHAPE
  const showInitial = options.showInitial !== false
  const palette = buildPalette(descriptor.gradient, { colors: options.colors, hue: options.hue })

  const data = descriptor.letter !== null ? LETTERFORMS[descriptor.letter] : undefined

  let mark: SceneMark
  let placedBounds
  let authorAnchor
  if (data) {
    const placement = placeLetter(data.bbox)
    mark = { path: data.path, transform: placement.transform, fillRule: 'evenodd' }
    placedBounds = placement.bounds
    authorAnchor = data.anchor
  } else {
    const placement = placeholderMark()
    mark = { path: UNIT_CIRCLE_PATH, transform: placement.transform, fillRule: 'nonzero' }
    placedBounds = placement.bounds
    authorAnchor = undefined
  }

  const placedAnchor = resolveEyeAnchor(placedBounds, authorAnchor)
  // Face-only: no letter to sit above, so drop the eyes to just above centre.
  const anchor = showInitial ? placedAnchor : { ...placedAnchor, cx: CANONICAL_SIZE / 2, cy: 46 }

  return {
    canonicalSize: CANONICAL_SIZE,
    shape,
    isPlaceholder: descriptor.isPlaceholder,
    palette,
    mark,
    eyes: { variant: descriptor.eyeVariant, scale: anchor.scale, centers: eyeCenters(anchor) },
    outline: palette.outline,
    safeRadius: SAFE_RADIUS,
    showInitial,
  }
}
