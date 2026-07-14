import { describe, it, expect } from 'vitest'
import {
  oklchToHex,
  oklchToSrgb,
  srgbToHex,
  hexToSrgb,
  mixOklch,
  apcaLc,
  WHITE,
} from '../src/core/oklch'
import { buildPalette, LEGIBILITY_FLOOR_LC, type Palette } from '../src/core/palette'
import { deriveGlyph } from '../src/core/seed'
import type { GradientParams } from '../src/core/types'

const HEX6 = /^#[0-9a-f]{6}$/

function params(over: Partial<GradientParams> = {}): GradientParams {
  return { hue: 0.5, hueSpread: 0.3, chroma: 0.5, lightness: 0.4, angle: 0.25, variant: 0.2, ...over }
}

function allStops(p: Palette): Array<{ offset: number; color: string; opacity: number }> {
  return [...p.wash.stops, ...p.flares.flatMap((f) => f.stops), ...p.markShade.stops]
}

describe('oklch conversions', () => {
  it('maps achromatic anchors exactly', () => {
    expect(oklchToHex({ L: 1, C: 0, H: 0 })).toBe('#ffffff')
    expect(oklchToHex({ L: 0, C: 0, H: 0 })).toBe('#000000')
  })

  it('round-trips sRGB primaries close to their hex', () => {
    // OKLCH of sRGB red ≈ L 0.628, C 0.258, H 29.23
    const red = oklchToHex({ L: 0.6279, C: 0.2577, H: 29.23 })
    const [r, g, b] = hexToSrgb(red)
    expect(r).toBeGreaterThan(0.95)
    expect(g).toBeLessThan(0.15)
    expect(b).toBeLessThan(0.15)
  })

  it('never emits an oklch() string — output is always #rrggbb', () => {
    for (let h = 0; h < 360; h += 23) {
      const hex = oklchToHex({ L: 0.6, C: 0.15, H: h })
      expect(hex).toMatch(HEX6)
    }
  })

  it('gamut-clamps out-of-sRGB OKLCH to a valid, in-range hex', () => {
    // L 0.7, C 0.5 is far outside the sRGB gamut for most hues.
    for (let h = 0; h < 360; h += 30) {
      const srgb = oklchToSrgb({ L: 0.7, C: 0.5, H: h })
      for (const c of srgb) {
        expect(c).toBeGreaterThanOrEqual(0)
        expect(c).toBeLessThanOrEqual(1)
      }
      expect(srgbToHex(srgb)).toMatch(HEX6)
    }
  })

  it('mixOklch interpolates hue along the shortest arc', () => {
    // 350° -> 10° should pass through 0°, not sweep down through 180°.
    const mid = mixOklch({ L: 0.5, C: 0.1, H: 350 }, { L: 0.5, C: 0.1, H: 10 }, 0.5)
    expect(((mid.H % 360) + 360) % 360).toBeCloseTo(0, 5)
  })
})

describe('APCA legibility signal', () => {
  it('is ~0 for identical colors and large for white on black', () => {
    expect(Math.abs(apcaLc(WHITE, WHITE))).toBeLessThan(1)
    expect(Math.abs(apcaLc(WHITE, [0, 0, 0]))).toBeGreaterThan(100)
  })

  it('white contrast falls as the background lightens', () => {
    const onDark = Math.abs(apcaLc(WHITE, hexToSrgb('#222222')))
    const onMid = Math.abs(apcaLc(WHITE, hexToSrgb('#888888')))
    const onPale = Math.abs(apcaLc(WHITE, hexToSrgb('#eeeeee')))
    expect(onDark).toBeGreaterThan(onMid)
    expect(onMid).toBeGreaterThan(onPale)
  })
})

describe('buildPalette — structure & determinism', () => {
  it('is deterministic for identical params', () => {
    expect(buildPalette(params())).toEqual(buildPalette(params()))
  })

  it('emits only #rrggbb colors — no oklch() anywhere in the palette', () => {
    const json = JSON.stringify(buildPalette(params()))
    expect(json).not.toContain('oklch(')
    for (const s of allStops(buildPalette(params()))) expect(s.color).toMatch(HEX6)
    expect(buildPalette(params()).backdrop).toMatch(HEX6)
  })

  it('orders wash stops ascending with offsets and opacities in range', () => {
    const p = buildPalette(params())
    for (const grad of [p.wash.stops, ...p.flares.map((f) => f.stops), p.markShade.stops]) {
      let prev = -1
      for (const s of grad) {
        expect(s.offset).toBeGreaterThanOrEqual(0)
        expect(s.offset).toBeLessThanOrEqual(1)
        expect(s.offset).toBeGreaterThanOrEqual(prev)
        expect(s.opacity).toBeGreaterThanOrEqual(0)
        expect(s.opacity).toBeLessThanOrEqual(1)
        prev = s.offset
      }
    }
  })

  it('adds a second flare only for high-variant seeds', () => {
    expect(buildPalette(params({ variant: 0.1 })).flares).toHaveLength(1)
    expect(buildPalette(params({ variant: 0.9 })).flares).toHaveLength(2)
  })

  it('keeps radial flare centers inside the tile', () => {
    for (let a = 0; a <= 1; a += 0.1) {
      for (const f of buildPalette(params({ angle: a })).flares) {
        expect(f.cx).toBeGreaterThanOrEqual(0)
        expect(f.cx).toBeLessThanOrEqual(1)
        expect(f.cy).toBeGreaterThanOrEqual(0)
        expect(f.cy).toBeLessThanOrEqual(1)
      }
    }
  })
})

describe('buildPalette — white-mark legibility (R7, AE3)', () => {
  it('AE3/R7: the white mark stays legible over the pool for every seed', () => {
    // The milk-and-pool palette seats the mark on a controlled pool core, so it
    // is legible by construction; the outline is a backstop that rarely fires.
    // The guarantee is: legible tone OR an outline is applied — never a wash-out.
    for (const over of [
      { lightness: 0, chroma: 0 },
      { lightness: 1, chroma: 1 },
      { lightness: 0.5, chroma: 0.5 },
      { lightness: 0.97, chroma: 0.2 },
    ]) {
      const p = buildPalette(params(over))
      const legible = Math.abs(p.markContrastLc) >= LEGIBILITY_FLOOR_LC || p.outline !== null
      expect(legible, JSON.stringify(over)).toBe(true)
    }
  })

  it('when the outline backstop fires, it is a well-formed low-contrast treatment', () => {
    // Construct the branch directly: a background lighter than the palette ever
    // produces would trip the outline; assert its shape when it exists.
    const p = buildPalette(params({ lightness: 1, chroma: 0.1 }))
    if (p.outline) {
      expect(p.outline.color).toMatch(HEX6)
      expect(p.outline.opacity).toBeGreaterThan(0)
      expect(p.outline.opacity).toBeLessThanOrEqual(1)
      expect(p.outline.widthRatio).toBeGreaterThan(0)
    } else {
      // No outline means the palette already cleared the legibility floor.
      expect(Math.abs(p.markContrastLc)).toBeGreaterThanOrEqual(LEGIBILITY_FLOOR_LC)
    }
  })
})

describe('buildPalette — legibility holds across real seeds', () => {
  it('every generated color is valid hex and every mark is legible (palette-guaranteed)', () => {
    for (let i = 0; i < 200; i++) {
      const p = buildPalette(deriveGlyph(`palette-seed-${i}`).gradient)
      for (const s of allStops(p)) expect(s.color, `seed ${i}`).toMatch(HEX6)
      const legible = Math.abs(p.markContrastLc) >= LEGIBILITY_FLOOR_LC || p.outline !== null
      expect(legible, `seed ${i} not legible`).toBe(true)
    }
  })
})
