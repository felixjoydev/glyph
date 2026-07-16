import { describe, it, expect } from 'vitest'
import { renderGlyphSvg, glyphDataUri, buildPalette, PRESET_PALETTES } from '../src/index'
import { deriveGlyph } from '../src/core/seed'

const HEX6 = /^#[0-9a-f]{6}$/
/** Large-bold mark floor (matches palette.test.ts). */
const MARK_FLOOR_LC = 52

describe('custom colors — deterministic + additive', () => {
  it('is deterministic and differs from the default palette', () => {
    const a = renderGlyphSvg({ seed: 'Ada', colors: PRESET_PALETTES.ocean, idPrefix: 'x' })
    const b = renderGlyphSvg({ seed: 'Ada', colors: PRESET_PALETTES.ocean, idPrefix: 'x' })
    expect(a).toBe(b)
    expect(a).not.toBe(renderGlyphSvg({ seed: 'Ada', idPrefix: 'x' }))
  })

  it('a single hue lock changes output and stays deterministic', () => {
    const a = renderGlyphSvg({ seed: 'Ada', hue: 200, idPrefix: 'x' })
    expect(a).toBe(renderGlyphSvg({ seed: 'Ada', hue: 200, idPrefix: 'x' }))
    expect(a).not.toBe(renderGlyphSvg({ seed: 'Ada', idPrefix: 'x' }))
  })

  it('omitting colors is byte-identical to the auto palette (non-breaking)', () => {
    expect(renderGlyphSvg({ seed: 'Ada', idPrefix: 'x' })).toBe(
      renderGlyphSvg({ seed: 'Ada', colors: undefined, hue: undefined, idPrefix: 'x' }),
    )
  })

  it('the mark stays legible under custom colors (contrast-solved)', () => {
    for (let i = 0; i < 60; i++) {
      const g = deriveGlyph(`brand-${i}`).gradient
      for (const opts of [{ colors: PRESET_PALETTES.ocean }, { hue: 40 }, { hue: 280 }]) {
        const p = buildPalette(g, opts)
        expect(Math.abs(p.markContrastLc), `seed ${i} ${JSON.stringify(opts)}`).toBeGreaterThanOrEqual(MARK_FLOOR_LC)
        expect(p.gradientMark).toMatch(HEX6)
        expect(p.flatMark).toMatch(HEX6)
      }
    }
  })

  it('invalid custom hex never throws (falls back to the auto hue)', () => {
    expect(() => buildPalette(deriveGlyph('x').gradient, { colors: ['not-a-color'] })).not.toThrow()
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

describe('glyphDataUri', () => {
  it('returns a decodable image/svg+xml data URI', () => {
    const uri = glyphDataUri({ seed: 'Ada', size: 64 })
    expect(uri.startsWith('data:image/svg+xml,')).toBe(true)
    const svg = decodeURIComponent(uri.slice('data:image/svg+xml,'.length))
    expect(svg.startsWith('<svg')).toBe(true)
    expect(svg).toContain('</svg>')
  })
})

describe('face-only (showInitial: false)', () => {
  it('drops the letter (no scale-transformed mark) but keeps frame + eyes', () => {
    const withLetter = renderGlyphSvg({ seed: 'Ada', idPrefix: 'x' })
    const faceOnly = renderGlyphSvg({ seed: 'Ada', showInitial: false, idPrefix: 'x' })
    expect(faceOnly).not.toBe(withLetter)
    // Only the letter/placeholder mark carries a scale() transform; eyes don't.
    expect(withLetter).toContain('scale(')
    expect(faceOnly).not.toContain('scale(')
    // Still an avatar: gradient defs + a clip remain.
    expect(faceOnly).toContain('<radialGradient')
    expect(faceOnly).toContain('clip-path')
  })
})
