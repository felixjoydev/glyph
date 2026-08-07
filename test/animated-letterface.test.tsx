// @vitest-environment jsdom
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest'
import { render, cleanup, act } from '@testing-library/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { AnimatedLetterface } from '../src/react/AnimatedLetterface'
import { LetterfaceProvider } from '../src/react/LetterfaceProvider'
import { resolveMotion } from '../src/react/useLetterfaceMotion'
import { renderLetterface } from '../src/core/render'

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

describe('<AnimatedLetterface> — reduced-motion → static frame (AE5, R12)', () => {
  it('renders the exact canonical static frame under reduced-motion', () => {
    mockReducedMotion(true)
    const { container } = render(<AnimatedLetterface seed="john" mode="animated" idPrefix="t" />)
    const svg = container.querySelector('svg')!
    // No animation machinery
    expect(container.querySelector('style')).toBeNull()
    expect(container.querySelector('.letterface-flare')).toBeNull()
    // Byte-identical to the core static frame
    const core = renderLetterface({ seed: 'john', idPrefix: 't' })
    const norm = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    norm.innerHTML = core.markup
    expect(svg.innerHTML).toBe(norm.innerHTML)
  })

  it('SSR renders static first (server snapshot = reduced), avoiding a motion flash', () => {
    // No matchMedia on the server → getServerSnapshot() = reduced = static.
    const ssr = renderToStaticMarkup(<AnimatedLetterface seed="john" mode="animated" idPrefix="t" />)
    expect(ssr).not.toContain('letterface-flare')
    expect(ssr).not.toContain('<style')
    expect(ssr).toContain(renderLetterface({ seed: 'john', idPrefix: 't' }).markup)
  })
})

describe('<AnimatedLetterface> — animated tree (R10)', () => {
  beforeEach(() => mockReducedMotion(false))

  it('renders blink + living-gradient hooks and an inline stylesheet', () => {
    const { container } = render(<AnimatedLetterface seed="john" mode="animated" idPrefix="t" />)
    const svg = container.querySelector('svg')!
    expect(svg.classList.contains('letterface--ambient')).toBe(true)
    expect(container.querySelector('style')?.textContent).toContain('@keyframes letterface-blink')
    expect(container.querySelector('.letterface-flare')).not.toBeNull()
    expect(container.querySelectorAll('.letterface-eye')).toHaveLength(2)
  })

  it('the animated tree keeps the same identity (mark path + gradients) as static', () => {
    const { container } = render(<AnimatedLetterface seed="Priya" mode="animated" idPrefix="p" />)
    const core = renderLetterface({ seed: 'Priya', idPrefix: 'p' })
    // same clip id, same letter path present
    expect(container.querySelector('#p-clip')).not.toBeNull()
    const markPath = /d="(M[^"]+Z)"/.exec(core.markup)![1]
    expect(container.querySelector(`path[d="${markPath}"]`)).not.toBeNull()
  })
})

describe('<AnimatedLetterface> — mode precedence integration (AE6)', () => {
  beforeEach(() => mockReducedMotion(false))

  it('provider animated + instance list → static; instance animated override → animated', () => {
    const { container } = render(
      <LetterfaceProvider mode="animated">
        <AnimatedLetterface seed="a" context="list" idPrefix="l" />
        <AnimatedLetterface seed="a" mode="animated" idPrefix="m" />
      </LetterfaceProvider>,
    )
    const svgs = [...container.querySelectorAll('svg')]
    // list instance is static (no flare group); animated instance has one
    const listSvg = svgs.find((s) => s.querySelector('#l-clip'))!
    const animSvg = svgs.find((s) => s.querySelector('#m-clip'))!
    expect(listSvg.querySelector('.letterface-flare')).toBeNull()
    expect(animSvg.querySelector('.letterface-flare')).not.toBeNull()
  })

  it('solo context → interactive tree that is keyboard/touch focusable', () => {
    const { container } = render(<AnimatedLetterface seed="a" context="solo" idPrefix="s" />)
    const svg = container.querySelector('svg')!
    expect(svg.classList.contains('letterface--interactive')).toBe(true)
    expect(svg.getAttribute('tabindex')).toBe('0')
    // interaction triggers exist in the stylesheet (hover + focus + active)
    const css = container.querySelector('style')!.textContent!
    expect(css).toContain(':hover')
    expect(css).toContain(':focus')
    expect(css).toContain(':active')
  })
})

describe('<AnimatedLetterface> — runtime reduced-motion flip (R12)', () => {
  it('settles an animating avatar to the static frame when reduced-motion turns on', () => {
    const rm = mockReducedMotion(false)
    const { container } = render(<AnimatedLetterface seed="john" mode="animated" idPrefix="t" />)
    expect(container.querySelector('.letterface-flare')).not.toBeNull() // animating

    rm.set(true) // user enables reduce-motion at runtime

    expect(container.querySelector('.letterface-flare')).toBeNull() // settled to static
    expect(container.querySelector('style')).toBeNull()
    const svg = container.querySelector('svg')!
    const core = renderLetterface({ seed: 'john', idPrefix: 't' })
    const norm = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    norm.innerHTML = core.markup
    expect(svg.innerHTML).toBe(norm.innerHTML)
  })
})
