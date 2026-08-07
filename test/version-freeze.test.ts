import { describe, it, expect } from 'vitest'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { renderLetterfaceSvg } from '../src/core/render'
import { deriveLetterface } from '../src/core/seed'
import { eyeVariants, MAPPING_VERSION } from '../src/core/version'
import type { Shape } from '../src/core/types'

interface CorpusEntry {
  seed: string
  shape: Shape
  svgSha256: string
}
interface Corpus {
  idPrefix: string
  size: number
  entries: CorpusEntry[]
}

const here = dirname(fileURLToPath(import.meta.url))
const corpus = JSON.parse(readFileSync(join(here, '__fixtures__/corpus.json'), 'utf8')) as Corpus
const sha256 = (s: string): string => createHash('sha256').update(s).digest('hex')

describe('version freeze — growing a set never changes existing avatars (AE8, R19)', () => {
  it('every v1 corpus avatar re-renders byte-identically at its pinned version', () => {
    for (const entry of corpus.entries) {
      const svg = renderLetterfaceSvg({
        seed: entry.seed,
        shape: entry.shape,
        size: corpus.size,
        idPrefix: corpus.idPrefix,
        mappingVersion: MAPPING_VERSION,
      })
      expect(sha256(svg), `${entry.seed} drifted on a frozen version`).toBe(entry.svgSha256)
    }
  })

  it('appending to a hypothetical vNext eye table leaves every v1 eyeIndex mapping intact', () => {
    const v1Eyes = eyeVariants(1)
    const grown = [...v1Eyes, 'future-a', 'future-b'] // append-only
    for (const entry of corpus.entries) {
      const d = deriveLetterface(entry.seed, 1)
      // The variant a v1 descriptor names lives at the same index in the grown table.
      expect(grown[d.eyeIndex]).toBe(d.eyeVariant)
      expect(v1Eyes[d.eyeIndex]).toBe(d.eyeVariant)
    }
  })

  it('drift is detectable: reordering the v1 eye table would change identity for some seed', () => {
    // Demonstrates the snapshot test has teeth — a change to the frozen table
    // (reorder/removal) moves at least one seed's eye, which changes its SVG.
    const v1Eyes = eyeVariants(1)
    const reordered = [...v1Eyes].reverse()
    const changed = corpus.entries.some((entry) => {
      const d = deriveLetterface(entry.seed, 1)
      return reordered[d.eyeIndex] !== d.eyeVariant
    })
    expect(changed).toBe(true)
  })
})
