import { describe, it, expect } from 'vitest'
import { renderGlyphSvg, renderGlyph, renderScene, serializeGlyph } from '../src/core/render'
import { deriveGlyph } from '../src/core/seed'
import { buildPalette } from '../src/core/palette'
import { composeGlyph } from '../src/core/compose'

const SVG_OPEN = /^<svg /

describe('renderGlyphSvg — determinism & identity (AE1, R1)', () => {
  it('same seed → byte-identical SVG across runs', () => {
    expect(renderGlyphSvg({ seed: 'John Smith' })).toBe(renderGlyphSvg({ seed: 'John Smith' }))
  })

  it('different seeds → different SVG', () => {
    expect(renderGlyphSvg({ seed: 'John Smith' })).not.toBe(renderGlyphSvg({ seed: 'John Doe' }))
  })

  it('normalization holds through render: casing/whitespace do not change output', () => {
    const base = renderGlyphSvg({ seed: 'john', idPrefix: 'x' })
    expect(renderGlyphSvg({ seed: ' John ', idPrefix: 'x' })).toBe(base)
    expect(renderGlyphSvg({ seed: 'JOHN', idPrefix: 'x' })).toBe(base)
  })

  it('produces a well-formed single <svg> root with a 100-unit integer viewBox', () => {
    const svg = renderGlyphSvg({ seed: 'Zoe' })
    expect(svg).toMatch(SVG_OPEN)
    expect(svg.endsWith('</svg>')).toBe(true)
    expect(svg).toContain('viewBox="0 0 100 100"')
    expect(svg.match(/<svg /g)).toHaveLength(1)
  })
})

describe('renderGlyphSvg — output invariants (R4, R9)', () => {
  const svg = renderGlyphSvg({ seed: 'Priya Kumar', shape: 'circle', label: 'Priya Kumar' })

  it('contains no <text> element (vector paths only, font-independent)', () => {
    expect(svg).not.toMatch(/<text[\s>]/)
  })

  it('contains no filter primitives (static path is filter-free)', () => {
    expect(svg).not.toContain('<filter')
    expect(svg).not.toContain('feGaussianBlur')
    expect(svg).not.toContain('filter="url')
  })

  it('emits sRGB hex only — never an oklch() color', () => {
    expect(svg).not.toContain('oklch(')
    // every color reference is a hex value or a url() gradient
    const colors = svg.match(/(?:fill|stroke|stop-color)="([^"]+)"/g) ?? []
    for (const c of colors) {
      const val = c.split('"')[1]!
      expect(val === 'none' || /^#[0-9a-f]{6}$/.test(val) || val.startsWith('url(')).toBe(true)
    }
  })

  it('paints a soft multi-stop flare (a linear wash + at least one radial glow)', () => {
    expect(svg).toContain('<linearGradient')
    expect(svg).toContain('<radialGradient')
    expect((svg.match(/<stop /g) ?? []).length).toBeGreaterThanOrEqual(6)
  })
})

describe('renderGlyphSvg — placeholder (AE7, R18)', () => {
  it('empty and whitespace seeds render the same fixed placeholder SVG', () => {
    const empty = renderGlyphSvg({ seed: '', idPrefix: 'p' })
    expect(renderGlyphSvg({ seed: '   ', idPrefix: 'p' })).toBe(empty)
    expect(renderGlyphSvg({ seed: null, idPrefix: 'p' })).toBe(empty)
    expect(empty).toMatch(SVG_OPEN)
  })

  it('non-Latin and letterless seeds render the same placeholder SVG through the full render', () => {
    const placeholder = renderGlyphSvg({ seed: '', idPrefix: 'p' })
    for (const seed of ['你好', '123', '!!!', '   ', '·–·']) {
      expect(renderGlyphSvg({ seed, idPrefix: 'p' }), seed).toBe(placeholder)
    }
    // ...but a letter after non-letters is NOT the placeholder
    expect(renderGlyphSvg({ seed: '123a', idPrefix: 'p' })).not.toBe(placeholder)
  })
})

describe('renderGlyphSvg — outline serialization (R7, AE3)', () => {
  it('serializes an outline as a paint-order stroke when the scene carries one', () => {
    // The milk-and-pool palette rarely emits an outline, so exercise the render
    // path directly with a scene that has one — the R7 backstop serialization.
    const scene = composeGlyph(deriveGlyph('outline-scene'))
    const withOutline = { ...scene, outline: { color: '#334455', opacity: 0.4, widthRatio: 0.02 } }
    const svg = serializeGlyph(renderScene(withOutline, { idPrefix: 'o' }))
    expect(svg).toContain('paint-order="stroke"')
    expect(svg).toContain('stroke="#334455"')
    expect(svg).toContain('stroke-width="2"') // 0.02 * 100 canonical units
    expect(svg).toContain('stroke-opacity="0.4"')
  })

  it('a legible palette (the common case) renders no outline stroke on the mark', () => {
    let clearSeed: string | undefined
    for (let i = 0; i < 500 && !clearSeed; i++) {
      const d = deriveGlyph(`clear-${i}`)
      if (!d.isPlaceholder && !buildPalette(d.gradient).outline) clearSeed = `clear-${i}`
    }
    expect(clearSeed, 'expected a non-outlined palette in 500 seeds').toBeDefined()
    expect(renderGlyphSvg({ seed: clearSeed!, idPrefix: 'o' })).not.toContain('paint-order="stroke"')
  })
})

describe('renderGlyphSvg — background is XML-escaped (injection safety)', () => {
  it('escapes an attribute-breaking background rather than emitting raw markup', () => {
    const svg = renderGlyphSvg({ seed: 'x', idPrefix: 'b', background: '#000"><script>alert(1)</script>' })
    expect(svg).not.toContain('<script>')
    expect(svg).toContain('&quot;') // the injected quote is escaped
    expect(svg).toContain('&lt;script&gt;')
  })

  it('passes a normal hex background through unchanged', () => {
    expect(renderGlyphSvg({ seed: 'x', idPrefix: 'b', background: '#abcdef' })).toContain(
      'fill="#abcdef"',
    )
  })
})

describe('renderGlyphSvg — accessibility (R21)', () => {
  it('with a label: role="img" + aria-label + <title>', () => {
    const svg = renderGlyphSvg({ seed: 'john', label: 'John Smith' })
    expect(svg).toContain('role="img"')
    expect(svg).toContain('aria-label="John Smith"')
    expect(svg).toContain('<title>John Smith</title>')
    expect(svg).not.toContain('aria-hidden')
  })

  it('without a label: decorative aria-hidden, no role', () => {
    const svg = renderGlyphSvg({ seed: 'john' })
    expect(svg).toContain('aria-hidden="true"')
    expect(svg).not.toContain('role="img"')
    expect(svg).not.toContain('<title>')
  })

  it('escapes XML-significant characters in the label', () => {
    const svg = renderGlyphSvg({ seed: 'x', label: 'A & B <c> "d"' })
    expect(svg).toContain('aria-label="A &amp; B &lt;c&gt; &quot;d&quot;"')
    expect(svg).not.toContain('<c>')
  })
})

describe('renderGlyphSvg — id namespacing (R14 SSR groundwork)', () => {
  it('distinct idPrefix values yield non-colliding ids', () => {
    const a = renderGlyphSvg({ seed: 'john', idPrefix: 'a1' })
    const b = renderGlyphSvg({ seed: 'john', idPrefix: 'b2' })
    expect(a).toContain('id="a1-clip"')
    expect(b).toContain('id="b2-clip"')
    // Two SVGs in one doc share no gradient/clip id.
    const idsA = new Set(([...a.matchAll(/id="([^"]+)"/g)].map((m) => m[1])))
    const idsB = new Set(([...b.matchAll(/id="([^"]+)"/g)].map((m) => m[1])))
    for (const id of idsA) expect(idsB.has(id!)).toBe(false)
  })

  it('sanitizes unsafe idPrefix characters', () => {
    const svg = renderGlyphSvg({ seed: 'x', idPrefix: 'a b/c#d' })
    expect(svg).toContain('id="a-b-c-d-clip"')
  })

  it('defaults idPrefix deterministically per seed', () => {
    expect(renderGlyphSvg({ seed: 'john' })).toContain('id="glyph-')
  })
})

describe('renderGlyph — parts for React (SSR-safe)', () => {
  it('splits into spreadable root attributes and inner markup that re-serialize', () => {
    const rendered = renderGlyph({ seed: 'john', label: 'John', size: 64 })
    expect(rendered.attributes.width).toBe(64)
    expect(rendered.attributes.viewBox).toBe('0 0 100 100')
    expect(rendered.attributes.role).toBe('img')
    expect(rendered.markup).not.toContain('<svg')
    expect(serializeGlyph(rendered)).toBe(renderGlyphSvg({ seed: 'john', label: 'John', size: 64 }))
  })

  it('honors size and background options', () => {
    const svg = renderGlyphSvg({ seed: 'x', size: 256, background: '#ffffff' })
    expect(svg).toContain('width="256"')
    expect(svg).toContain('height="256"')
    expect(svg).toContain('fill="#ffffff"')
  })
})
