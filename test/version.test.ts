import { describe, it, expect } from 'vitest'
import {
  MAPPING_VERSION,
  VERSION_TABLES,
  getVersionTable,
  eyeVariants,
  supportedLetters,
  isSupportedVersion,
} from '../src/core/version'
import { deriveLetterface } from '../src/core/seed'

describe('version registry (R19)', () => {
  it('exposes MAPPING_VERSION as the latest and defaults to it', () => {
    expect(MAPPING_VERSION).toBe(1)
    expect(isSupportedVersion(1)).toBe(true)
    expect(isSupportedVersion(99)).toBe(false)
  })

  it('v1 supports the full lowercase a-z letter set', () => {
    const letters = supportedLetters(1)
    expect(letters).toHaveLength(26)
    expect(letters).toContain('a')
    expect(letters).toContain('z')
  })

  it('v1 ships a non-trivial, frozen eye registry', () => {
    const eyes = eyeVariants(1)
    expect(eyes.length).toBeGreaterThanOrEqual(6)
    // Registry is append-only and its order is the index contract.
    expect(new Set(eyes).size).toBe(eyes.length) // no duplicate ids
  })

  it('version tables are frozen at runtime (mutation is a no-op / throws)', () => {
    expect(Object.isFrozen(VERSION_TABLES)).toBe(true)
    expect(Object.isFrozen(getVersionTable(1))).toBe(true)
    expect(Object.isFrozen(getVersionTable(1).eyes)).toBe(true)
    expect(() => {
      // @ts-expect-error deliberately attempting a forbidden mutation
      getVersionTable(1).eyes.push('tampered')
    }).toThrow()
  })

  it('throws a clear error for an unknown version', () => {
    expect(() => getVersionTable(2 as never)).toThrow(/version/i)
  })
})

describe('version freeze — appending never changes existing avatars (AE8, R19)', () => {
  it('a hypothetical vNext eye table that only appends leaves v1 eyeIndex mapping intact', () => {
    // Simulate the guarantee at the index level: appending to the eye list must
    // not change the modulo result for any existing hash, because we only ever
    // grow the list (never reorder / remove).
    const v1Eyes = eyeVariants(1)
    const grown = [...v1Eyes, 'future-a', 'future-b'] // append-only

    // The v1 descriptor pins its eyeVariant by *value*, resolved against v1Eyes.
    const seeds = ['john', 'Zoe', 'a-really-long-name', 'priya@example.com']
    for (const seed of seeds) {
      const d = deriveLetterface(seed) // pinned to MAPPING_VERSION (v1)
      // The variant the descriptor names still lives at the same index in v1's table.
      expect(v1Eyes[d.eyeIndex]).toBe(d.eyeVariant)
      // And appending to a future table never moves a v1 index.
      expect(grown[d.eyeIndex]).toBe(d.eyeVariant)
    }
  })

  it('re-deriving a pinned-version avatar is stable', () => {
    const a = deriveLetterface('john', 1)
    const b = deriveLetterface('john', 1)
    expect(a).toEqual(b)
    expect(a.version).toBe(1)
  })
})
