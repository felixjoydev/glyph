import { describe, it, expect } from 'vitest'
import {
  deriveLetterface,
  normalizeSeed,
  firstLetterKey,
  fnv1a32,
  mulberry32,
} from '../src/core/seed'
import { MAPPING_VERSION, eyeVariants } from '../src/core/version'

describe('normalizeSeed (R17)', () => {
  it('trims, NFC-normalizes, and case-folds to a stable form', () => {
    expect(normalizeSeed('john')).toBe('john')
    expect(normalizeSeed(' John ')).toBe('john')
    expect(normalizeSeed('JOHN')).toBe('john')
    expect(normalizeSeed('  JoHn  ')).toBe('john')
  })

  it('collapses decomposed and precomposed forms to the same string (NFC)', () => {
    // "é" as U+00E9 vs "e" + U+0301 combining acute
    expect(normalizeSeed('é')).toBe(normalizeSeed('é'))
  })

  it('returns empty string for null, undefined, empty, and whitespace-only', () => {
    expect(normalizeSeed(null)).toBe('')
    expect(normalizeSeed(undefined)).toBe('')
    expect(normalizeSeed('')).toBe('')
    expect(normalizeSeed('   ')).toBe('')
    expect(normalizeSeed('\t\n ')).toBe('')
  })
})

describe('firstLetterKey (R3, R18)', () => {
  it('returns the first Latin letter as a lowercase a-z key', () => {
    expect(firstLetterKey('john', MAPPING_VERSION)).toBe('j')
    expect(firstLetterKey('  Zoe', MAPPING_VERSION)).toBe('z')
  })

  it('skips leading non-letters to the first letter', () => {
    expect(firstLetterKey('123a', MAPPING_VERSION)).toBe('a')
    expect(firstLetterKey('123@x.com', MAPPING_VERSION)).toBe('x')
    expect(firstLetterKey('...bob', MAPPING_VERSION)).toBe('b')
  })

  it('folds common Latin diacritics to their base a-z letter', () => {
    expect(firstLetterKey('Ángel', MAPPING_VERSION)).toBe('a') // Ángel
    expect(firstLetterKey('éric', MAPPING_VERSION)).toBe('e') // éric
    expect(firstLetterKey('Ñoño', MAPPING_VERSION)).toBe('n') // Ñoño
  })

  it('folds stroked / ligature Latin letters NFD leaves intact', () => {
    expect(firstLetterKey('Łukasz', MAPPING_VERSION)).toBe('l') // Ł
    expect(firstLetterKey('Ørsted', MAPPING_VERSION)).toBe('o') // Ø
    expect(firstLetterKey('Đinh', MAPPING_VERSION)).toBe('d') // Đ
    expect(firstLetterKey('Æsir', MAPPING_VERSION)).toBe('a') // Æ
    expect(firstLetterKey('Ħagar', MAPPING_VERSION)).toBe('h') // Ħ
  })

  it('returns null when there is no usable Latin letter', () => {
    expect(firstLetterKey('123', MAPPING_VERSION)).toBeNull()
    expect(firstLetterKey('!!!', MAPPING_VERSION)).toBeNull()
    expect(firstLetterKey('你好', MAPPING_VERSION)).toBeNull() // 你好 (non-Latin)
  })
})

describe('fnv1a32 + mulberry32 primitives', () => {
  it('fnv1a32 is deterministic and returns an unsigned 32-bit int', () => {
    const a = fnv1a32(new TextEncoder().encode('john'))
    const b = fnv1a32(new TextEncoder().encode('john'))
    expect(a).toBe(b)
    expect(a).toBeGreaterThanOrEqual(0)
    expect(a).toBeLessThanOrEqual(0xffffffff)
    expect(Number.isInteger(a)).toBe(true)
    // Different inputs -> (near-certainly) different hashes
    expect(fnv1a32(new TextEncoder().encode('john'))).not.toBe(
      fnv1a32(new TextEncoder().encode('john ')),
    )
  })

  it('fnv1a32 matches the known FNV-1a 32-bit vector for empty input', () => {
    // FNV-1a offset basis, 2166136261
    expect(fnv1a32(new Uint8Array())).toBe(2166136261)
  })

  it('mulberry32 yields a deterministic float stream in [0, 1)', () => {
    const r1 = mulberry32(12345)
    const r2 = mulberry32(12345)
    for (let i = 0; i < 100; i++) {
      const v = r1()
      expect(v).toBe(r2())
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThan(1)
    }
  })
})

describe('deriveLetterface — determinism & identity (AE1, R1, R2)', () => {
  it('is deterministic: same seed -> deeply equal descriptor across runs', () => {
    expect(deriveLetterface('John Smith')).toEqual(deriveLetterface('John Smith'))
    expect(deriveLetterface('john@example.com')).toEqual(deriveLetterface('john@example.com'))
  })

  it('AE1: "John Smith" and "John Doe" share the letter J but differ in eyes and gradient', () => {
    const smith = deriveLetterface('John Smith')
    const doe = deriveLetterface('John Doe')
    expect(smith.letter).toBe('j')
    expect(doe.letter).toBe('j')
    expect(smith.isPlaceholder).toBe(false)
    expect(doe.isPlaceholder).toBe(false)
    // Distinctness: at least one of (eye, gradient) differs — in practice both.
    const differs =
      smith.eyeIndex !== doe.eyeIndex ||
      JSON.stringify(smith.gradient) !== JSON.stringify(doe.gradient)
    expect(differs).toBe(true)
  })

  it('R17: casing / surrounding whitespace does not change the descriptor', () => {
    const base = deriveLetterface('john')
    expect(deriveLetterface(' John ')).toEqual(base)
    expect(deriveLetterface('JOHN')).toEqual(base)
    expect(deriveLetterface('  JoHn')).toEqual(base)
  })

  it('reports the mapping version and a resolved eyeVariant from the registry', () => {
    const d = deriveLetterface('Zoe')
    expect(d.version).toBe(MAPPING_VERSION)
    expect(eyeVariants(MAPPING_VERSION)).toContain(d.eyeVariant)
    expect(d.eyeVariant).toBe(eyeVariants(MAPPING_VERSION)[d.eyeIndex])
  })

  it('draws all six gradient params in [0, 1)', () => {
    const g = deriveLetterface('Priya').gradient
    for (const key of ['hue', 'hueSpread', 'chroma', 'lightness', 'angle', 'variant'] as const) {
      expect(g[key], key).toBeGreaterThanOrEqual(0)
      expect(g[key], key).toBeLessThan(1)
    }
  })
})

describe('deriveLetterface — placeholder (AE7, R18)', () => {
  const fixed = deriveLetterface('')

  it('empty, whitespace, null, and undefined all resolve to the same fixed placeholder', () => {
    expect(deriveLetterface('   ')).toEqual(fixed)
    expect(deriveLetterface(null)).toEqual(fixed)
    expect(deriveLetterface(undefined)).toEqual(fixed)
    expect(fixed.isPlaceholder).toBe(true)
    expect(fixed.letter).toBeNull()
  })

  it('non-Latin or letterless seeds fall back to the same fixed placeholder', () => {
    expect(deriveLetterface('123')).toEqual(fixed)
    expect(deriveLetterface('!!!')).toEqual(fixed)
    expect(deriveLetterface('你好')).toEqual(fixed) // 你好
  })

  it('a letter appearing after non-letters is NOT a placeholder', () => {
    const d = deriveLetterface('123a')
    expect(d.isPlaceholder).toBe(false)
    expect(d.letter).toBe('a')
  })

  it('the placeholder still carries a concrete eye + gradient (fixed letterface, gradient, eyes)', () => {
    expect(fixed.eyeVariant).toBeTruthy()
    expect(fixed.gradient.hue).toBeGreaterThanOrEqual(0)
  })
})

describe('deriveLetterface — distribution & same-initial spread (R3)', () => {
  it('spreads eye variants across many same-initial seeds (no digit-slice artifact)', () => {
    const counts = new Map<number, number>()
    const N = 400
    for (let i = 0; i < N; i++) {
      const d = deriveLetterface(`aaa${i}`) // all first-letter "a"
      expect(d.letter).toBe('a')
      counts.set(d.eyeIndex, (counts.get(d.eyeIndex) ?? 0) + 1)
    }
    const variantCount = eyeVariants(MAPPING_VERSION).length
    // Uses most of the available eye variants...
    expect(counts.size).toBeGreaterThanOrEqual(Math.min(variantCount, 6))
    // ...and no single variant dominates absurdly (guards against a constant lane).
    const maxShare = Math.max(...counts.values()) / N
    expect(maxShare).toBeLessThan(0.5)
  })

  it('gradient hue is well spread across seeds (mean near 0.5)', () => {
    let sum = 0
    const N = 500
    for (let i = 0; i < N; i++) sum += deriveLetterface(`user-${i}`).gradient.hue
    const mean = sum / N
    expect(mean).toBeGreaterThan(0.35)
    expect(mean).toBeLessThan(0.65)
  })

  it('eyeIndex and gradient.hue are decorrelated (different lanes)', () => {
    // If the two lanes were the same draw, eyeIndex would track hue buckets.
    const rows: Array<{ eye: number; hue: number }> = []
    for (let i = 0; i < 300; i++) {
      const d = deriveLetterface(`corr-${i}`)
      rows.push({ eye: d.eyeIndex, hue: d.gradient.hue })
    }
    // For each eye index, hue should still range widely (not collapse to a band).
    const byEye = new Map<number, number[]>()
    for (const r of rows) {
      const arr = byEye.get(r.eye) ?? []
      arr.push(r.hue)
      byEye.set(r.eye, arr)
    }
    let widePopulations = 0
    for (const hues of byEye.values()) {
      if (hues.length < 8) continue
      const range = Math.max(...hues) - Math.min(...hues)
      if (range > 0.5) widePopulations++
    }
    expect(widePopulations).toBeGreaterThanOrEqual(2)
  })
})
