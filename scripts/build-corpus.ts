/**
 * Golden-corpus generator (U10).
 *
 * Mints the determinism baseline: for each representative seed it records the
 * sha256 of the canonical SVG string (the cross-platform determinism tripwire)
 * and the sha256 of the resvg PNG (single-platform regression detection, tagged
 * with the platform + resvg version it was minted on).
 *
 * The baseline is PROVISIONAL until the author's final art replaces the
 * placeholders: regenerate (`npm run corpus:build`) on a real art drop or a
 * deliberate, reviewed change — a plain drift on a frozen mapping version is a
 * release blocker, not a re-baseline.
 */

import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { Resvg } from '@resvg/resvg-js'
import { renderLetterfaceSvg } from '../src/core/render'
import { MAPPING_VERSION } from '../src/core/version'
import type { Shape } from '../src/core/types'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..')
const OUT = join(root, 'test/__fixtures__/corpus.json')

/** Fixed identity namespace so the SVG string is fully deterministic. */
const ID_PREFIX = 'letterface'
const SIZE = 128

/** Representative seeds: names, email, UUID, empty/whitespace, non-Latin, diacritic, same-initial pairs, letterless. */
const SEEDS: ReadonlyArray<{ seed: string; shape: Shape }> = [
  { seed: 'John Smith', shape: 'squircle' },
  { seed: 'John Doe', shape: 'circle' },
  { seed: 'jane@example.com', shape: 'square' },
  { seed: '550e8400-e29b-41d4-a716-446655440000', shape: 'rounded' },
  { seed: 'Zoe', shape: 'squircle' },
  { seed: 'Aaron', shape: 'circle' },
  { seed: 'Aaliyah', shape: 'circle' },
  { seed: 'Wendell', shape: 'square' },
  { seed: 'Ángel', shape: 'squircle' },
  { seed: 'Éric', shape: 'circle' },
  { seed: 'Priya Kumar', shape: 'squircle' },
  { seed: '', shape: 'squircle' },
  { seed: '   ', shape: 'circle' },
  { seed: '你好', shape: 'squircle' },
  { seed: '123', shape: 'square' },
  { seed: '123a', shape: 'rounded' },
]

function sha256(data: string | Uint8Array): string {
  return createHash('sha256').update(data).digest('hex')
}

function resvgVersion(): string {
  const pkg = JSON.parse(readFileSync(join(root, 'node_modules/@resvg/resvg-js/package.json'), 'utf8')) as {
    version: string
  }
  return pkg.version
}

function main(): void {
  const entries = SEEDS.map(({ seed, shape }) => {
    const svg = renderLetterfaceSvg({ seed, shape, size: SIZE, idPrefix: ID_PREFIX })
    const png = new Resvg(svg, { fitTo: { mode: 'width', value: SIZE } }).render().asPng()
    return { seed, shape, svgSha256: sha256(svg), pngSha256: sha256(png) }
  })

  const corpus = {
    note: 'Golden determinism corpus. Provisional until final art lands. Regenerate with `npm run corpus:build`.',
    mappingVersion: MAPPING_VERSION,
    idPrefix: ID_PREFIX,
    size: SIZE,
    provisional: true,
    png: {
      platform: `${process.platform}-${process.arch}`,
      resvgVersion: resvgVersion(),
    },
    entries,
  }

  writeFileSync(OUT, `${JSON.stringify(corpus, null, 2)}\n`, 'utf8')
  // eslint-disable-next-line no-console
  console.log(`letterface build-corpus: wrote ${entries.length} entries -> ${OUT} (png platform ${corpus.png.platform}, resvg ${corpus.png.resvgVersion})`)
}

main()
