import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync, readFileSync, readdirSync, existsSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { generate, parseCli, outputHash, run, type CliOptions } from '../src/cli/index'
import { renderLetterfaceSvg } from '../src/core/render'

let dir: string
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'letterface-cli-'))
})
afterEach(() => {
  rmSync(dir, { recursive: true, force: true })
})

function opts(over: Partial<CliOptions> = {}): CliOptions {
  return {
    shape: 'squircle',
    size: 128,
    scale: 1,
    format: 'svg',
    mappingVersion: 1,
    outDir: dir,
    ...over,
  }
}

describe('parseCli — argument handling', () => {
  it('parses a single seed with defaults', () => {
    const p = parseCli(['Jordan'])
    expect(p.kind).toBe('generate')
    if (p.kind !== 'generate') throw new Error('expected generate')
    expect(p.seeds).toEqual(['Jordan'])
    expect(p.options.shape).toBe('squircle')
    expect(p.options.size).toBe(128)
    expect(p.options.format).toBe('svg')
    expect(p.batch).toBe(false)
  })

  it('parses options and a batch from stdin', () => {
    const p = parseCli(['--shape', 'circle', '--format', 'both', '--size', '64', '-o', 'out'], () => 'a\nb\nc\n')
    expect(p.kind).toBe('generate')
    if (p.kind !== 'generate') throw new Error('expected generate')
    expect(p.seeds).toEqual(['a', 'b', 'c'])
    expect(p.options.shape).toBe('circle')
    expect(p.options.format).toBe('both')
    expect(p.options.size).toBe(64)
    expect(p.batch).toBe(true)
    expect(p.options.manifestPath).toBe(join('out', 'manifest.json'))
  })

  it('rejects invalid options with a clear error', () => {
    expect(parseCli(['x', '--shape', 'triangle']).kind).toBe('error')
    expect(parseCli(['x', '--size', '-4']).kind).toBe('error')
    expect(parseCli(['x', '--size', '99999']).kind).toBe('error') // over MAX_SIZE
    expect(parseCli(['x', '--scale', '99']).kind).toBe('error') // over MAX_SCALE
    expect(parseCli(['x', '--format', 'gif']).kind).toBe('error')
    expect(parseCli(['x', '--mapping-version', '99']).kind).toBe('error')
    expect(parseCli(['x', '--background', 'red']).kind).toBe('error') // non-hex
    expect(parseCli(['x', '--input', 'f.txt']).kind).toBe('error') // positional + input
  })

  it('shows help when given --help or no input', () => {
    expect(parseCli(['--help']).kind).toBe('help')
    expect(parseCli([]).kind).toBe('help')
  })

  it('reads seeds from an --input file, filtering blank lines', () => {
    const f = join(dir, 'seeds.txt')
    writeFileSync(f, 'Ada\nGrace\n\nHopper\n')
    const p = parseCli(['--input', f])
    expect(p.kind).toBe('generate')
    if (p.kind !== 'generate') throw new Error('expected generate')
    expect(p.seeds).toEqual(['Ada', 'Grace', 'Hopper'])
    expect(p.batch).toBe(true)
  })

  it('surfaces a clear IO error for an unreadable --input file', () => {
    const p = parseCli(['--input', join(dir, 'nope.txt')])
    expect(p.kind).toBe('error')
    if (p.kind !== 'error') throw new Error('expected error')
    expect(p.message).toContain('cannot read --input')
  })
})

describe('generate — SVG output (F3, R15, R16)', () => {
  it('writes an SVG whose content equals the core SVG for that seed', async () => {
    const res = await generate(['John Smith'], opts())
    expect(res.entries).toHaveLength(1)
    const file = join(dir, res.entries[0]!.files.svg!)
    const written = readFileSync(file, 'utf8')
    const expected = renderLetterfaceSvg({
      seed: 'John Smith',
      shape: 'squircle',
      size: 128,
      idPrefix: `g${outputHash('John Smith', opts())}`,
    })
    expect(written).toBe(expected)
  })

  it('names files by content hash and writes a seed→file manifest', async () => {
    const seeds = ['John Smith', 'Jane Doe', 'priya@example.com']
    const res = await generate(seeds, opts({ manifestPath: join(dir, 'manifest.json') }))
    // hash-named files, never the raw seed
    for (const e of res.entries) {
      expect(e.files.svg).toMatch(/^letterface-[0-9a-f]{16}\.svg$/)
      expect(e.files.svg).not.toContain('@')
    }
    const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'))
    expect(manifest.entries).toHaveLength(3)
    expect(manifest.entries.map((e: { seed: string }) => e.seed)).toEqual(seeds)
    expect(manifest.mappingVersion).toBe(1)
  })

  it('produces safe, unique, collision-free filenames for tricky seeds', async () => {
    const seeds = ['jan@x.com', '../etc', 'John Smith', 'Jane Smith']
    const res = await generate(seeds, opts())
    const names = res.entries.map((e) => e.files.svg!)
    expect(new Set(names).size).toBe(names.length) // unique
    for (const n of names) {
      expect(n).not.toContain('/')
      expect(n).not.toContain('@')
      expect(n).not.toContain('..')
      expect(existsSync(join(dir, n))).toBe(true)
    }
  })

  it('AE8: pinning --mapping-version reproduces a v1 avatar', async () => {
    const res = await generate(['john'], opts({ mappingVersion: 1 }))
    const written = readFileSync(join(dir, res.entries[0]!.files.svg!), 'utf8')
    const expected = renderLetterfaceSvg({ seed: 'john', shape: 'squircle', size: 128, mappingVersion: 1, idPrefix: `g${outputHash('john', opts({ mappingVersion: 1 }))}` })
    expect(written).toBe(expected)
  })
})

describe('generate — PNG output (R16)', () => {
  it('rasterizes a correctly-sized PNG that is byte-identical across runs', async () => {
    const a = mkdtempSync(join(tmpdir(), 'letterface-a-'))
    const b = mkdtempSync(join(tmpdir(), 'letterface-b-'))
    try {
      const resA = await generate(['Zoe'], opts({ outDir: a, format: 'png', size: 64 }))
      const resB = await generate(['Zoe'], opts({ outDir: b, format: 'png', size: 64 }))
      const pngA = readFileSync(join(a, resA.entries[0]!.files.png!))
      const pngB = readFileSync(join(b, resB.entries[0]!.files.png!))
      expect(Buffer.compare(pngA, pngB)).toBe(0) // deterministic
      // PNG magic + IHDR width = 64
      expect(pngA.subarray(0, 8)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
      expect(pngA.readUInt32BE(16)).toBe(64) // width in IHDR
    } finally {
      rmSync(a, { recursive: true, force: true })
      rmSync(b, { recursive: true, force: true })
    }
  }, 30000)

  it('clamps a degenerate pixel size (size*scale rounds to 0) to at least 1px', async () => {
    const res = await generate(['x'], opts({ size: 1, scale: 0.4, format: 'png' }))
    const png = readFileSync(join(dir, res.entries[0]!.files.png!))
    expect(png.readUInt32BE(16)).toBeGreaterThanOrEqual(1) // IHDR width, never 0
  }, 30000)

  it('format "both" writes an svg and a png sharing the base name', async () => {
    const res = await generate(['Kai'], opts({ format: 'both' }))
    const { svg, png } = res.entries[0]!.files
    expect(svg).toBeDefined()
    expect(png).toBeDefined()
    expect(svg!.replace(/\.svg$/, '')).toBe(png!.replace(/\.png$/, ''))
    expect(existsSync(join(dir, svg!))).toBe(true)
    expect(existsSync(join(dir, png!))).toBe(true)
  }, 30000)

  it('circle + no background → transparent corners; with background → opaque', async () => {
    const transparent = await generate(['Mira'], opts({ shape: 'circle', format: 'svg' }))
    const opaque = await generate(['Mira'], opts({ shape: 'circle', format: 'svg', background: '#abcdef' }))
    const tSvg = readFileSync(join(dir, transparent.entries[0]!.files.svg!), 'utf8')
    const oSvg = readFileSync(join(dir, opaque.entries[0]!.files.svg!), 'utf8')
    // A distinctive background color is baked into the SVG (a full-tile rect)
    // only when requested; transparent output never references it.
    expect(tSvg).not.toContain('#abcdef')
    expect(oSvg).toContain('<rect width="100" height="100" fill="#abcdef"/>')
  })
})

describe('run — end to end', () => {
  it('runs a single seed and reports success', async () => {
    let out = ''
    const code = await run(['Grace', '-o', dir], { write: (s) => (out += s), writeErr: () => {} })
    expect(code).toBe(0)
    expect(out).toContain('wrote 1 avatar')
    expect(readdirSync(dir).some((f) => f.endsWith('.svg'))).toBe(true)
  })

  it('returns a non-zero exit code and message on a bad option', async () => {
    let err = ''
    const code = await run(['x', '--shape', 'hexagon'], { write: () => {}, writeErr: (s) => (err += s) })
    expect(code).toBe(1)
    expect(err).toContain('invalid --shape')
  })
})
