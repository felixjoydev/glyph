// @vitest-environment jsdom
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest'
import { render, cleanup, act } from '@testing-library/react'
import { AnimatedGlyph } from '../src/react/AnimatedGlyph'
import { buildGooFilter, gooFilterId, GOO_MAX_SPREAD, GOO_MORPH_MS } from '../src/react/goo'
import { GOO_HEADROOM } from '../src/core/geometry'
import { deriveGlyph } from '../src/core/seed'
import { renderGlyph } from '../src/core/render'

/** Non-reduced matchMedia so the animated tree renders. */
function mockAnimated() {
  const mql = {
    matches: false,
    media: '',
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    onchange: null,
    dispatchEvent: () => true,
  }
  window.matchMedia = vi.fn().mockReturnValue(mql) as unknown as typeof window.matchMedia
}

/** Find a same-initial seed pair whose eye variants differ (a blink-swap case). */
function sameLetterDifferentEye(letter: string): [string, string] {
  const seen = new Map<string, string>()
  for (let i = 0; i < 5000; i++) {
    const seed = `${letter}${i}`
    const d = deriveGlyph(seed)
    if (d.letter !== letter) continue
    const other = seen.get(d.eyeVariant)
    if (other === undefined) {
      for (const [variant, s] of seen) {
        if (variant !== d.eyeVariant) return [s, seed]
      }
      seen.set(d.eyeVariant, seed)
    }
  }
  throw new Error(`no same-letter different-eye pair for "${letter}"`)
}

/** Find two same-initial seeds sharing an eye variant (→ a gradient-only change). */
function sameLetterSameEye(letter: string): [string, string] {
  const byEye = new Map<string, string>()
  for (let i = 0; i < 5000; i++) {
    const seed = `${letter}${i}`
    const d = deriveGlyph(seed)
    if (d.letter !== letter) continue
    const prev = byEye.get(d.eyeVariant)
    if (prev !== undefined) return [prev, seed]
    byEye.set(d.eyeVariant, seed)
  }
  throw new Error(`no same-letter same-eye pair for "${letter}"`)
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('goo filter (U9)', () => {
  it('builds a metaball filter: blur → alpha threshold → composite, sRGB, wide region', () => {
    const f = buildGooFilter('x-goo')
    expect(f).toContain('color-interpolation-filters="sRGB"')
    expect(f).toContain('<feGaussianBlur')
    expect(f).toContain('<feColorMatrix')
    expect(f).toContain('0 0 0 18 -7') // alpha row (multiplier ≤ 20 for Safari iOS)
    expect(f).toContain('<feBlend')
    // fewer than ~6 animated primitives
    expect((f.match(/<fe/g) ?? []).length).toBeLessThan(6)
  })

  it('goo spread fits the safe-zone headroom reserved in geometry (R6)', () => {
    expect(GOO_MAX_SPREAD).toBeLessThanOrEqual(GOO_HEADROOM + 1e-9)
  })

  it('namespaces the filter id by prefix', () => {
    expect(gooFilterId('abc')).toBe('abc-goo')
  })
})

describe('<AnimatedGlyph> — letter goo-morph fires only on initial change (AE4)', () => {
  beforeEach(() => mockAnimated())

  it('same initial (J → Ja): eyes swap, letter does NOT goo-morph', () => {
    const [a, b] = sameLetterDifferentEye('j')
    const { container, rerender } = render(<AnimatedGlyph seed={a} mode="animated" idPrefix="t" />)
    act(() => {
      rerender(<AnimatedGlyph seed={b} mode="animated" idPrefix="t" />)
    })
    expect(container.querySelector('#t-goo')).toBeNull() // no goo morph
    expect(container.querySelector('.glyph-eye-swap')).not.toBeNull() // blink-masked swap
    expect(container.querySelector('.glyph-morph-in')).toBeNull()
  })

  it('changed initial (Jan → Kan): letter goo-morphs with outgoing + incoming layers', () => {
    const { container, rerender } = render(<AnimatedGlyph seed="Jan" mode="animated" idPrefix="t" />)
    act(() => {
      rerender(<AnimatedGlyph seed="Kan" mode="animated" idPrefix="t" />)
    })
    expect(container.querySelector('#t-goo')).not.toBeNull() // goo filter present
    expect(container.querySelector('.glyph-morph-out')).not.toBeNull()
    expect(container.querySelector('.glyph-morph-in')).not.toBeNull()
    expect(container.querySelector('g[filter="url(#t-goo)"]')).not.toBeNull()
  })

  it('settles back to a single crisp glyph after the morph duration', () => {
    vi.useFakeTimers()
    const { container, rerender } = render(<AnimatedGlyph seed="Jan" mode="animated" idPrefix="t" />)
    act(() => rerender(<AnimatedGlyph seed="Kan" mode="animated" idPrefix="t" />))
    expect(container.querySelector('.glyph-morph-out')).not.toBeNull()
    act(() => vi.advanceTimersByTime(GOO_MORPH_MS + 20))
    expect(container.querySelector('.glyph-morph-out')).toBeNull()
    expect(container.querySelector('#t-goo')).toBeNull()
  })
})

describe('<AnimatedGlyph> — placeholder morph endpoints & interruption (AE4)', () => {
  beforeEach(() => mockAnimated())

  it('backspace to empty morphs out to the placeholder; typing from empty morphs in', () => {
    const { container, rerender } = render(<AnimatedGlyph seed="Jan" mode="animated" idPrefix="t" />)
    act(() => rerender(<AnimatedGlyph seed="" mode="animated" idPrefix="t" />)) // letter → placeholder
    expect(container.querySelector('#t-goo')).not.toBeNull()
    act(() => rerender(<AnimatedGlyph seed="Bob" mode="animated" idPrefix="t" />)) // placeholder → letter
    expect(container.querySelector('#t-goo')).not.toBeNull()
  })

  it('rapid input cancels the in-flight transition (no pile-up)', () => {
    vi.useFakeTimers()
    const { container, rerender } = render(<AnimatedGlyph seed="Ann" mode="animated" idPrefix="t" />)
    act(() => rerender(<AnimatedGlyph seed="Ben" mode="animated" idPrefix="t" />))
    act(() => vi.advanceTimersByTime(GOO_MORPH_MS / 3))
    act(() => rerender(<AnimatedGlyph seed="Cal" mode="animated" idPrefix="t" />)) // interrupt
    // exactly one outgoing + one incoming layer — no accumulation
    expect(container.querySelectorAll('.glyph-morph-out')).toHaveLength(1)
    expect(container.querySelectorAll('.glyph-morph-in')).toHaveLength(1)
  })

  it('a gradient-only change settles an in-flight morph (no stranded goo)', () => {
    const [k1, k2] = sameLetterSameEye('k') // same letter k + same eye → gradient-only between them
    const { container, rerender } = render(<AnimatedGlyph seed="Jan" mode="animated" idPrefix="t" />)
    act(() => rerender(<AnimatedGlyph seed={k1} mode="animated" idPrefix="t" />)) // J→K morph
    expect(container.querySelector('#t-goo')).not.toBeNull()
    act(() => rerender(<AnimatedGlyph seed={k2} mode="animated" idPrefix="t" />)) // gradient-only
    expect(container.querySelector('#t-goo')).toBeNull() // settled, not stranded
    expect(container.querySelector('.glyph-morph-out')).toBeNull()
  })

  it('a mode/context flip settles an in-flight transition', () => {
    const { container, rerender } = render(<AnimatedGlyph seed="Jan" mode="animated" idPrefix="t" />)
    act(() => rerender(<AnimatedGlyph seed="Kan" mode="animated" idPrefix="t" />)) // morph
    expect(container.querySelector('#t-goo')).not.toBeNull()
    act(() => rerender(<AnimatedGlyph seed="Kan" context="solo" idPrefix="t" />)) // ambient→interactive flip
    expect(container.querySelector('#t-goo')).toBeNull() // settled
  })

  it('unmounting mid-transition clears the settle timer without error', () => {
    vi.useFakeTimers()
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { container, rerender, unmount } = render(<AnimatedGlyph seed="Jan" mode="animated" idPrefix="t" />)
    act(() => rerender(<AnimatedGlyph seed="Kan" mode="animated" idPrefix="t" />))
    expect(container.querySelector('#t-goo')).not.toBeNull()
    unmount()
    act(() => vi.advanceTimersByTime(GOO_MORPH_MS + 50)) // timer would fire post-unmount if not cleaned up
    expect(errSpy).not.toHaveBeenCalled()
    errSpy.mockRestore()
  })
})

describe('<AnimatedGlyph> — reduced-motion bypasses the goo (AE4/AE5)', () => {
  it('renders the filter-free canonical frame, byte-matching the static component', () => {
    const mql = {
      matches: true, // reduced
      media: '',
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      onchange: null,
      dispatchEvent: () => true,
    }
    window.matchMedia = vi.fn().mockReturnValue(mql) as unknown as typeof window.matchMedia

    const { container } = render(<AnimatedGlyph seed="Kan" mode="animated" idPrefix="t" />)
    const svg = container.querySelector('svg')!
    expect(svg.querySelector('filter')).toBeNull() // goo bypassed
    expect(container.querySelector('style')).toBeNull()
    const norm = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    norm.innerHTML = renderGlyph({ seed: 'Kan', idPrefix: 't' }).markup
    expect(svg.innerHTML).toBe(norm.innerHTML)
  })
})
