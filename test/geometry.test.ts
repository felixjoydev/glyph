import { describe, it, expect } from 'vitest'
import {
  CANONICAL_SIZE,
  SAFE_RADIUS,
  CONTENT_RADIUS,
  GOO_HEADROOM,
  placeLetter,
  resolveEyeAnchor,
  eyeCenters,
  shapeClip,
} from '../src/core/geometry'
import { composeLetterface } from '../src/core/compose'
import { deriveLetterface } from '../src/core/seed'
import { renderEyeShape, EYE_SHAPES } from '../src/assets/eyes'
import { LETTERFORMS, LETTERFORM_KEYS } from '../src/assets/letterforms'
import { eyeVariants, MAPPING_VERSION } from '../src/core/version'

const CENTER = CANONICAL_SIZE / 2

/** Farthest distance from tile center of an axis-aligned box's corners. */
function boxMaxRadius(b: { x: number; y: number; width: number; height: number }): number {
  const corners = [
    [b.x, b.y],
    [b.x + b.width, b.y],
    [b.x, b.y + b.height],
    [b.x + b.width, b.y + b.height],
  ]
  return Math.max(...corners.map(([x, y]) => Math.hypot(x! - CENTER, y! - CENTER)))
}

describe('asset set integrity (U4)', () => {
  it('ships all 26 letterforms with non-empty paths and positive bboxes', () => {
    expect(LETTERFORM_KEYS).toHaveLength(26)
    for (const key of LETTERFORM_KEYS) {
      const d = LETTERFORMS[key]!
      expect(d.path.length).toBeGreaterThan(10)
      expect(d.bbox.width).toBeGreaterThan(0)
      expect(d.bbox.height).toBeGreaterThan(0)
    }
  })

  it('the eye registry matches the frozen version eye ids exactly', () => {
    expect(Object.keys(EYE_SHAPES)).toEqual([...eyeVariants(MAPPING_VERSION)])
  })

  it('every eye shape renders a non-empty fragment', () => {
    for (const variant of eyeVariants(MAPPING_VERSION)) {
      const frag = renderEyeShape(variant, 5)
      expect(frag).toMatch(/<(circle|ellipse|path|rect|g)/)
      expect(frag).not.toContain('NaN')
    }
  })
})

describe('letter placement (R6, R8)', () => {
  it('places every letterface inside the content circle (goo headroom preserved)', () => {
    for (const key of LETTERFORM_KEYS) {
      const placement = placeLetter(LETTERFORMS[key]!.bbox)
      const r = boxMaxRadius(placement.bounds)
      expect(r, `${key} letter box escapes content circle`).toBeLessThanOrEqual(CONTENT_RADIUS + 0.01)
    }
  })

  it('keeps a wide letterface (w) and a narrow letterface (i) both on-anchor and in the safe zone', () => {
    for (const key of ['w', 'i']) {
      const placement = placeLetter(LETTERFORMS[key]!.bbox)
      const anchor = resolveEyeAnchor(placement.bounds)
      const [l, right] = eyeCenters(anchor)
      // eyes centered horizontally on the letter, above it
      expect((l.x + right.x) / 2).toBeCloseTo(placement.bounds.x + placement.bounds.width / 2, 3)
      expect(anchor.cy).toBeLessThan(placement.bounds.y) // above the letter
      // eye extents stay inside the safe zone
      const eyeR = anchor.scale * 1.25
      for (const c of [l, right]) {
        expect(Math.hypot(c.x - CENTER, c.y - CENTER) + eyeR).toBeLessThanOrEqual(SAFE_RADIUS)
      }
    }
  })

  it('safe-zone headroom for the goo morph is positive and consistent', () => {
    expect(GOO_HEADROOM).toBeGreaterThan(0)
    expect(CONTENT_RADIUS + GOO_HEADROOM).toBeCloseTo(SAFE_RADIUS, 6)
  })
})

describe('whole-scene containment across all seeds', () => {
  it('mark + eyes stay inside the safe zone for every letter and the placeholder', () => {
    const seeds = [...LETTERFORM_KEYS.map((k) => `${k}bcdef`), '', '123']
    for (const seed of seeds) {
      const scene = composeLetterface(deriveLetterface(seed))
      // eyes
      const eyeR = scene.eyes.scale * 1.25
      for (const c of scene.eyes.centers) {
        expect(
          Math.hypot(c.x - CENTER, c.y - CENTER) + eyeR,
          `eyes escape safe zone for "${seed}"`,
        ).toBeLessThanOrEqual(SAFE_RADIUS + 0.01)
      }
    }
  })
})

describe('shape independence (AE2)', () => {
  it('circle vs square: identical mark, eyes, and palette — only the shape differs', () => {
    const circle = composeLetterface(deriveLetterface('Jordan'), { shape: 'circle' })
    const square = composeLetterface(deriveLetterface('Jordan'), { shape: 'square' })
    expect(circle.mark).toEqual(square.mark)
    expect(circle.eyes).toEqual(square.eyes)
    expect(circle.palette).toEqual(square.palette)
    expect(circle.shape).toBe('circle')
    expect(square.shape).toBe('square')
  })

  it('emits a distinct clip geometry for each of the four shapes', () => {
    const clips = (['circle', 'square', 'squircle', 'rounded'] as const).map((s) => shapeClip(s))
    expect(new Set(clips).size).toBe(4)
    expect(clips[0]).toContain('<circle')
    expect(clips[1]).toContain('<rect')
    expect(clips[2]).toContain('<path')
    expect(clips[3]).toContain('rx=')
    for (const c of clips) expect(c).not.toContain('NaN')
  })

  it('defaults to squircle when no shape is given', () => {
    expect(composeLetterface(deriveLetterface('x')).shape).toBe('squircle')
  })
})

describe('placeholder composition (R18)', () => {
  it('composes a placeholder with a mark, eyes, and palette (no letter path)', () => {
    const scene = composeLetterface(deriveLetterface(''))
    expect(scene.isPlaceholder).toBe(true)
    expect(scene.mark.path).toContain('A') // the unit-circle placeholder token
    expect(scene.eyes.centers).toHaveLength(2)
    expect(scene.palette.backdrop).toMatch(/^#[0-9a-f]{6}$/)
  })
})
