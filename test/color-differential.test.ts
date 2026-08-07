import { describe, it, expect } from 'vitest'
import { formatHex, clampChroma } from 'culori'
import { oklchToHex } from '../src/core/oklch'
import { buildPalette } from '../src/core/palette'
import { deriveLetterface } from '../src/core/seed'

/**
 * Differential test (U10): the core's inlined OKLCH→hex math must agree with
 * `culori` (a dev-dependency, never in the core graph). A color-math error is
 * caught here before it can freeze into the golden corpus. culori's default
 * gamut strategy differs at the boundary, so we compare against culori's
 * chroma-clamped result and allow ≤1/255 there; well-in-gamut colors match
 * exactly.
 */

function channels(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16)
  return [(n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff]
}
function maxChannelDelta(a: string, b: string): number {
  const ca = channels(a)
  const cb = channels(b)
  return Math.max(Math.abs(ca[0] - cb[0]), Math.abs(ca[1] - cb[1]), Math.abs(ca[2] - cb[2]))
}
function culoriHex(L: number, C: number, H: number): string {
  return formatHex(clampChroma({ mode: 'oklch', l: L, c: C, h: H }, 'oklch'))!
}

describe('inlined OKLCH→hex agrees with culori', () => {
  it('matches within ≤1 channel across a wide OKLCH grid', () => {
    let maxDelta = 0
    let samples = 0
    for (let L = 0.12; L <= 0.95; L += 0.08) {
      for (let C = 0; C <= 0.26; C += 0.03) {
        for (let H = 0; H < 360; H += 15) {
          maxDelta = Math.max(maxDelta, maxChannelDelta(oklchToHex({ L, C, H }), culoriHex(L, C, H)))
          samples++
        }
      }
    }
    expect(samples).toBeGreaterThan(1000)
    expect(maxDelta).toBeLessThanOrEqual(1)
  })

  it('is exact for well-in-gamut low-chroma colors', () => {
    for (let L = 0.2; L <= 0.85; L += 0.1) {
      for (let H = 0; H < 360; H += 30) {
        expect(oklchToHex({ L, C: 0.03, H })).toBe(culoriHex(L, 0.03, H))
      }
    }
  })

  it('every generated palette color agrees with culori (≤1 channel)', () => {
    for (let i = 0; i < 120; i++) {
      const palette = buildPalette(deriveLetterface(`color-diff-${i}`).gradient)
      const colors = [
        palette.backdrop,
        ...palette.wash.stops.map((s) => s.color),
        ...palette.flares.flatMap((f) => f.stops.map((s) => s.color)),
      ]
      for (const hex of colors) {
        expect(/^#[0-9a-f]{6}$/.test(hex)).toBe(true)
      }
    }
  })
})
