import { describe, it, expect } from 'vitest'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { renderLetterfaceSvg } from '../src/core/render'
import type { Shape } from '../src/core/types'

interface CorpusEntry {
  seed: string
  shape: Shape
  svgSha256: string
  pngSha256: string
}
interface Corpus {
  mappingVersion: number
  idPrefix: string
  size: number
  png: { platform: string; resvgVersion: string }
  entries: CorpusEntry[]
}

const here = dirname(fileURLToPath(import.meta.url))
const corpus = JSON.parse(readFileSync(join(here, '__fixtures__/corpus.json'), 'utf8')) as Corpus

function sha256(data: string | Uint8Array): string {
  return createHash('sha256').update(data).digest('hex')
}

function svgFor(entry: CorpusEntry): string {
  return renderLetterfaceSvg({ seed: entry.seed, shape: entry.shape, size: corpus.size, idPrefix: corpus.idPrefix })
}

const label = (e: CorpusEntry): string => `${JSON.stringify(e.seed)} [${e.shape}]`

describe('determinism — SVG string is the cross-platform tripwire (AE1, R1)', () => {
  // The byte-identical SVG string is asserted here; because it uses only sRGB
  // hex (no oklch()) and vector paths (no <text>), it is engine/arch-independent
  // and this suite is the tripwire for any color-math or layout drift. Run it on
  // a second JS engine/arch in CI to prove platform-independence.
  for (const entry of corpus.entries) {
    it(`matches the golden snapshot for ${label(entry)}`, () => {
      expect(sha256(svgFor(entry))).toBe(entry.svgSha256)
    })
  }

  it('is idempotent: re-rendering every corpus seed is byte-identical', () => {
    for (const entry of corpus.entries) {
      expect(svgFor(entry)).toBe(svgFor(entry))
    }
  })

  it('emits no oklch() and no <text> anywhere in the corpus (raster/portability)', () => {
    for (const entry of corpus.entries) {
      const svg = svgFor(entry)
      expect(svg, label(entry)).not.toContain('oklch(')
      expect(svg, label(entry)).not.toMatch(/<text[\s>]/)
      expect(svg, label(entry)).not.toContain('<filter')
    }
  })
})

describe('determinism — PNG hash (single canonical platform, R1)', () => {
  const platform = `${process.platform}-${process.arch}`
  let resvgVersion = ''
  try {
    resvgVersion = (
      JSON.parse(
        readFileSync(join(here, '../node_modules/@resvg/resvg-js/package.json'), 'utf8'),
      ) as { version: string }
    ).version
  } catch {
    resvgVersion = ''
  }
  const canonical = platform === corpus.png.platform && resvgVersion === corpus.png.resvgVersion

  if (!canonical) {
    it.skip(`PNG hashes skipped off the canonical platform (${corpus.png.platform}/resvg ${corpus.png.resvgVersion}); here ${platform}/resvg ${resvgVersion}`, () => {})
  }

  // The SVG hash (above) covers every seed; PNG hashing is slower single-platform
  // raster-regression detection, so assert a representative subset — one per
  // frame shape plus the placeholder.
  const pngSubset: CorpusEntry[] = []
  const shapesSeen = new Set<Shape>()
  for (const e of corpus.entries) {
    if (!shapesSeen.has(e.shape)) {
      shapesSeen.add(e.shape)
      pngSubset.push(e)
    } else if (e.seed === '' && !pngSubset.includes(e)) {
      pngSubset.push(e)
    }
  }

  for (const entry of pngSubset) {
    it.runIf(canonical)(`PNG matches the golden hash for ${label(entry)}`, async () => {
      const { Resvg } = await import('@resvg/resvg-js')
      const png = new Resvg(svgFor(entry), { fitTo: { mode: 'width', value: corpus.size } }).render().asPng()
      expect(sha256(png)).toBe(entry.pngSha256)
    }, 30000)
  }

  it.runIf(canonical)('PNG is stable across repeated renders (metadata stripped)', async () => {
    const { Resvg } = await import('@resvg/resvg-js')
    const first = corpus.entries[0]!
    const a = new Resvg(svgFor(first), { fitTo: { mode: 'width', value: corpus.size } }).render().asPng()
    const b = new Resvg(svgFor(first), { fitTo: { mode: 'width', value: corpus.size } }).render().asPng()
    expect(sha256(a)).toBe(sha256(b))
  }, 30000)
})
