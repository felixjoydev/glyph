// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { render, cleanup } from '@testing-library/react'
import { Letterface } from '../src/react/Letterface'
import { LetterfaceProvider, useLetterfaceDefaults } from '../src/react/LetterfaceProvider'
import { renderLetterface } from '../src/core/render'

afterEach(cleanup)

describe('<Letterface> — server-safe static render (R9, R14)', () => {
  it('server-renders to the core static SVG markup (hook-free, no client directive)', () => {
    const ssr = renderToStaticMarkup(<Letterface seed="john" idPrefix="t" label="John" />)
    const core = renderLetterface({ seed: 'john', idPrefix: 't', label: 'John' })
    expect(ssr).toContain(core.markup) // dangerouslySetInnerHTML injects it verbatim
    expect(ssr.startsWith('<svg')).toBe(true)
    expect(ssr).not.toContain('oklch(')
    expect(ssr).not.toContain('<text')
    expect(ssr).not.toContain('<filter')
  })

  it('SSR output is deterministic for the same tree', () => {
    const tree = <Letterface seed="Priya" idPrefix="x" />
    expect(renderToStaticMarkup(tree)).toBe(renderToStaticMarkup(tree))
  })

  it('client render (jsdom) produces the same inner SVG DOM as the core for a fixed idPrefix', () => {
    const { container } = render(<Letterface seed="john" idPrefix="t" />)
    const svg = container.querySelector('svg')!
    const core = renderLetterface({ seed: 'john', idPrefix: 't' })
    // Normalize the core markup through the same DOM serializer (jsdom rewrites
    // self-closing tags to explicit ones); the parsed DOM must be identical.
    const norm = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    norm.innerHTML = core.markup
    expect(svg.innerHTML).toBe(norm.innerHTML)
    expect(svg.getAttribute('viewBox')).toBe('0 0 100 100')
  })

  it('forwards className and style to the root <svg>', () => {
    const { container } = render(<Letterface seed="x" className="avatar" style={{ borderRadius: 8 }} />)
    const svg = container.querySelector('svg')!
    expect(svg.getAttribute('class')).toBe('avatar')
    expect(svg.style.borderRadius).toBe('8px')
  })

  it('renders the requested shape explicitly (identity is shape-independent, R8)', () => {
    expect(renderToStaticMarkup(<Letterface seed="a" idPrefix="c" shape="circle" />)).toContain(
      '<clipPath id="c-clip"><circle',
    )
    expect(renderToStaticMarkup(<Letterface seed="a" idPrefix="s" shape="square" />)).toContain(
      '<clipPath id="s-clip"><rect',
    )
  })
})

describe('<LetterfaceProvider> — app-wide default + override (AE6 groundwork, R11)', () => {
  function Probe({ tag }: { tag: (d: { shape: string; mode: string }) => void }): null {
    tag(useLetterfaceDefaults())
    return null
  }

  it('an instance inherits the provider default shape', () => {
    expect(
      renderToStaticMarkup(
        <LetterfaceProvider shape="circle">
          <Letterface seed="a" idPrefix="p1" />
        </LetterfaceProvider>,
      ),
    ).toContain('<clipPath id="p1-clip"><circle')
  })

  it('a per-instance shape overrides the provider default — only that instance differs', () => {
    const ssr = renderToStaticMarkup(
      <LetterfaceProvider shape="circle">
        <Letterface seed="a" idPrefix="p1" />
        <Letterface seed="a" idPrefix="p2" shape="square" />
      </LetterfaceProvider>,
    )
    expect(ssr).toContain('<clipPath id="p1-clip"><circle') // inherited
    expect(ssr).toContain('<clipPath id="p2-clip"><rect') // overridden
  })

  it('nested providers merge with the parent (only overridden keys change)', () => {
    let seen: { shape: string; mode: string } | null = null
    renderToStaticMarkup(
      <LetterfaceProvider shape="circle" mode="animated">
        <LetterfaceProvider shape="rounded">
          <Probe tag={(d) => (seen = d)} />
        </LetterfaceProvider>
      </LetterfaceProvider>,
    )
    expect(seen).toEqual({ shape: 'rounded', mode: 'animated' })
  })

  it('falls back to built-in defaults with no provider (squircle, static)', () => {
    let seen: { shape: string; mode: string } | null = null
    renderToStaticMarkup(<Probe tag={(d) => (seen = d)} />)
    expect(seen).toEqual({ shape: 'squircle', mode: 'static' })
  })
})

describe('<Letterface> — id namespacing & a11y (R21)', () => {
  it('two same-seed letterfaces on a page get unique ids via useId', () => {
    const { container } = render(
      <>
        <Letterface seed="same" />
        <Letterface seed="same" />
      </>,
    )
    const svgs = [...container.querySelectorAll('svg')]
    expect(svgs).toHaveLength(2)
    const idsA = new Set([...svgs[0]!.querySelectorAll('[id]')].map((el) => el.id))
    for (const el of svgs[1]!.querySelectorAll('[id]')) expect(idsA.has(el.id)).toBe(false)
  })

  it('with a label: role=img + aria-label; without: aria-hidden', () => {
    const labeled = renderToStaticMarkup(<Letterface seed="john" label="John Smith" />)
    expect(labeled).toContain('role="img"')
    expect(labeled).toContain('aria-label="John Smith"')

    const decorative = renderToStaticMarkup(<Letterface seed="john" />)
    expect(decorative).toContain('aria-hidden="true"')
    expect(decorative).not.toContain('role="img"')
  })
})
