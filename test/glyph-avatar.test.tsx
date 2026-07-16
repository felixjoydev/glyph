// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest'
import { render, cleanup, fireEvent } from '@testing-library/react'
import { GlyphAvatar } from '../src/react/GlyphAvatar'

afterEach(cleanup)

describe('<GlyphAvatar> — image with generated fallback', () => {
  it('renders the image when src is provided', () => {
    const { container } = render(<GlyphAvatar src="https://example.com/a.png" name="Ada" size={40} />)
    const img = container.querySelector('img')
    expect(img).not.toBeNull()
    expect(img!.getAttribute('src')).toBe('https://example.com/a.png')
    expect(container.querySelector('svg')).toBeNull()
  })

  it('falls back to a generated Glyph when there is no src', () => {
    const { container } = render(<GlyphAvatar name="Ada" size={40} />)
    expect(container.querySelector('img')).toBeNull()
    expect(container.querySelector('svg')).not.toBeNull()
  })

  it('falls back to the generated Glyph when the image fails to load', () => {
    const { container } = render(<GlyphAvatar src="https://example.com/broken.png" name="Ada" size={40} />)
    fireEvent.error(container.querySelector('img')!)
    expect(container.querySelector('img')).toBeNull()
    expect(container.querySelector('svg')).not.toBeNull()
  })

  it('uses name as the image alt by default', () => {
    const { container } = render(<GlyphAvatar src="https://example.com/a.png" name="Ada Lovelace" />)
    expect(container.querySelector('img')!.getAttribute('alt')).toBe('Ada Lovelace')
  })
})
