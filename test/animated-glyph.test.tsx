// @vitest-environment jsdom
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest'
import { render, cleanup, act } from '@testing-library/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { AnimatedGlyph } from '../src/react/AnimatedGlyph'
import { GlyphProvider } from '../src/react/GlyphProvider'
import { resolveMotion } from '../src/react/useGlyphMotion'
import { renderGlyph } from '../src/core/render'

/** A controllable matchMedia mock for the reduced-motion query. */
function mockReducedMotion(initial: boolean) {
  const listeners = new Set<() => void>()
  const mql = {
    matches: initial,
    media: '(prefers-reduced-motion: reduce)',
    addEventListener: (_: string, cb: () => void) => listeners.add(cb),
    removeEventListener: (_: string, cb: () => void) => listeners.delete(cb),
    addListener: (cb: () => void) => listeners.add(cb),
    removeListener: (cb: () => void) => listeners.delete(cb),
    onchange: null,
    dispatchEvent: () => true,
  }
  window.matchMedia = vi.fn().mockReturnValue(mql) as unknown as typeof window.matchMedia
  return {
    set(v: boolean) {
      mql.matches = v
      act(() => {
        for (const cb of listeners) cb()
      })
    },
  }
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('resolveMotion — precedence (pure, R11/R12/R13)', () => {
  it('reduced-motion beats everything', () => {
    expect(resolveMotion(true, 'animated', 'solo', 'animated')).toBe('static')
  })
  it('per-instance mode beats context and provider', () => {
    expect(resolveMotion(false, 'animated', 'list', 'static')).toBe('ambient')
    expect(resolveMotion(false, 'static', 'solo', 'animated')).toBe('static')
  })
  it('context beats the provider default', () => {
    expect(resolveMotion(false, undefined, 'solo', 'static')).toBe('interactive')
    expect(resolveMotion(false, undefined, 'list', 'animated')).toBe('static')
  })
  it('falls back to the provider default', () => {
    expect(resolveMotion(false, undefined, undefined, 'animated')).toBe('ambient')
    expect(resolveMotion(false, undefined, undefined, 'static')).toBe('static')
  })
})

describe('<AnimatedGlyph> — reduced-motion → static frame (AE5, R12)', () => {
  it('renders the exact canonical static frame under reduced-motion', () => {
    mockReducedMotion(true)
    const { container } = render(<AnimatedGlyph seed="john" mode="animated" idPrefix="t" />)
    const svg = container.querySelector('svg')!
    // No animation machinery
    expect(container.querySelector('style')).toBeNull()
    expect(container.querySelector('.glyph-flare')).toBeNull()
    // Byte-identical to the core static frame
    const core = renderGlyph({ seed: 'john', idPrefix: 't' })
    const norm = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    norm.innerHTML = core.markup
    expect(svg.innerHTML).toBe(norm.innerHTML)
  })

  it('SSR renders static first (server snapshot = reduced), avoiding a motion flash', () => {
    // No matchMedia on the server → getServerSnapshot() = reduced = static.
    const ssr = renderToStaticMarkup(<AnimatedGlyph seed="john" mode="animated" idPrefix="t" />)
    expect(ssr).not.toContain('glyph-flare')
    expect(ssr).not.toContain('<style')
    expect(ssr).toContain(renderGlyph({ seed: 'john', idPrefix: 't' }).markup)
  })
})

describe('<AnimatedGlyph> — animated tree (R10)', () => {
  beforeEach(() => mockReducedMotion(false))

  it('renders blink + living-gradient hooks and an inline stylesheet', () => {
    const { container } = render(<AnimatedGlyph seed="john" mode="animated" idPrefix="t" />)
    const svg = container.querySelector('svg')!
    expect(svg.classList.contains('glyph--ambient')).toBe(true)
    expect(container.querySelector('style')?.textContent).toContain('@keyframes glyph-blink')
    expect(container.querySelector('.glyph-flare')).not.toBeNull()
    expect(container.querySelectorAll('.glyph-eye')).toHaveLength(2)
  })

  it('the animated tree keeps the same identity (mark path + gradients) as static', () => {
    const { container } = render(<AnimatedGlyph seed="Priya" mode="animated" idPrefix="p" />)
    const core = renderGlyph({ seed: 'Priya', idPrefix: 'p' })
    // same clip id, same letter path present
    expect(container.querySelector('#p-clip')).not.toBeNull()
    const markPath = /d="(M[^"]+Z)"/.exec(core.markup)![1]
    expect(container.querySelector(`path[d="${markPath}"]`)).not.toBeNull()
  })
})

describe('<AnimatedGlyph> — mode precedence integration (AE6)', () => {
  beforeEach(() => mockReducedMotion(false))

  it('provider animated + instance list → static; instance animated override → animated', () => {
    const { container } = render(
      <GlyphProvider mode="animated">
        <AnimatedGlyph seed="a" context="list" idPrefix="l" />
        <AnimatedGlyph seed="a" mode="animated" idPrefix="m" />
      </GlyphProvider>,
    )
    const svgs = [...container.querySelectorAll('svg')]
    // list instance is static (no flare group); animated instance has one
    const listSvg = svgs.find((s) => s.querySelector('#l-clip'))!
    const animSvg = svgs.find((s) => s.querySelector('#m-clip'))!
    expect(listSvg.querySelector('.glyph-flare')).toBeNull()
    expect(animSvg.querySelector('.glyph-flare')).not.toBeNull()
  })

  it('solo context → interactive tree that is keyboard/touch focusable', () => {
    const { container } = render(<AnimatedGlyph seed="a" context="solo" idPrefix="s" />)
    const svg = container.querySelector('svg')!
    expect(svg.classList.contains('glyph--interactive')).toBe(true)
    expect(svg.getAttribute('tabindex')).toBe('0')
    // interaction triggers exist in the stylesheet (hover + focus + active)
    const css = container.querySelector('style')!.textContent!
    expect(css).toContain(':hover')
    expect(css).toContain(':focus')
    expect(css).toContain(':active')
  })
})

describe('<AnimatedGlyph> — runtime reduced-motion flip (R12)', () => {
  it('settles an animating avatar to the static frame when reduced-motion turns on', () => {
    const rm = mockReducedMotion(false)
    const { container } = render(<AnimatedGlyph seed="john" mode="animated" idPrefix="t" />)
    expect(container.querySelector('.glyph-flare')).not.toBeNull() // animating

    rm.set(true) // user enables reduce-motion at runtime

    expect(container.querySelector('.glyph-flare')).toBeNull() // settled to static
    expect(container.querySelector('style')).toBeNull()
    const svg = container.querySelector('svg')!
    const core = renderGlyph({ seed: 'john', idPrefix: 't' })
    const norm = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    norm.innerHTML = core.markup
    expect(svg.innerHTML).toBe(norm.innerHTML)
  })
})
