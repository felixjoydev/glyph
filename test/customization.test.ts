import { describe, it, expect } from 'vitest'
import { renderLetterfaceSvg, letterfaceDataUri, buildPalette, PRESET_PALETTES } from '../src/index'
import { deriveLetterface } from '../src/core/seed'

const HEX6 = /^#[0-9a-f]{6}$/
/** Large-bold mark floor (matches palette.test.ts). */
const MARK_FLOOR_LC = 52

describe('custom colors — deterministic + additive', () => {
  it('is deterministic and differs from the default palette', () => {
    const a = renderLetterfaceSvg({ seed: 'Ada', colors: PRESET_PALETTES.ocean, idPrefix: 'x' })
    const b = renderLetterfaceSvg({ seed: 'Ada', colors: PRESET_PALETTES.ocean, idPrefix: 'x' })
    expect(a).toBe(b)
    expect(a).not.toBe(renderLetterfaceSvg({ seed: 'Ada', idPrefix: 'x' }))
  })

  it('a single hue lock changes output and stays deterministic', () => {
    const a = renderLetterfaceSvg({ seed: 'Ada', hue: 200, idPrefix: 'x' })
    expect(a).toBe(renderLetterfaceSvg({ seed: 'Ada', hue: 200, idPrefix: 'x' }))
    expect(a).not.toBe(renderLetterfaceSvg({ seed: 'Ada', idPrefix: 'x' }))
  })

  it('omitting colors is byte-identical to the auto palette (non-breaking)', () => {
    expect(renderLetterfaceSvg({ seed: 'Ada', idPrefix: 'x' })).toBe(
      renderLetterfaceSvg({ seed: 'Ada', colors: undefined, hue: undefined, idPrefix: 'x' }),
    )
  })

  it('the mark stays legible under custom colors (contrast-solved)', () => {
    for (let i = 0; i < 60; i++) {
      const g = deriveLetterface(`brand-${i}`).gradient
      for (const opts of [{ colors: PRESET_PALETTES.ocean }, { hue: 40 }, { hue: 280 }]) {
        const p = buildPalette(g, opts)
        expect(Math.abs(p.markContrastLc), `seed ${i} ${JSON.stringify(opts)}`).toBeGreaterThanOrEqual(MARK_FLOOR_LC)
        expect(p.gradientMark).toMatch(HEX6)
        expect(p.flatMark).toMatch(HEX6)
      }
    }
  })

  it('invalid custom hex never throws (falls back to the auto hue)', () => {
    expect(() => buildPalette(deriveLetterface('x').gradient, { colors: ['not-a-color'] })).not.toThrow()
  })
})

describe('preset palettes', () => {
  it('every preset is a non-empty array of 6-digit hex', () => {
    for (const [name, palette] of Object.entries(PRESET_PALETTES)) {
      expect(palette.length, name).toBeGreaterThan(0)
      for (const c of palette) expect(c, name).toMatch(HEX6)
    }
  })
})

describe('letterfaceDataUri', () => {
  it('returns a decodable image/svg+xml data URI', () => {
    const uri = letterfaceDataUri({ seed: 'Ada', size: 64 })
    expect(uri.startsWith('data:image/svg+xml,')).toBe(true)
    const svg = decodeURIComponent(uri.slice('data:image/svg+xml,'.length))
    expect(svg.startsWith('<svg')).toBe(true)
    expect(svg).toContain('</svg>')
  })
})

describe('face-only (showInitial: false)', () => {
  it('drops the letter (no scale-transformed mark) but keeps frame + eyes', () => {
    const withLetter = renderLetterfaceSvg({ seed: 'Ada', idPrefix: 'x' })
    const faceOnly = renderLetterfaceSvg({ seed: 'Ada', showInitial: false, idPrefix: 'x' })
    expect(faceOnly).not.toBe(withLetter)
    // Only the letter/placeholder mark carries a scale() transform; eyes don't.
    expect(withLetter).toContain('scale(')
    expect(faceOnly).not.toContain('scale(')
    // Still an avatar: gradient defs + a clip remain.
    expect(faceOnly).toContain('<radialGradient')
    expect(faceOnly).toContain('clip-path')
  })
})
