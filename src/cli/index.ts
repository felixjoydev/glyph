/**
 * Letterface CLI (U7) — a batch pipeline that turns one seed or many into
 * deterministic SVG/PNG files for no-JS contexts (F3).
 *
 * The driving use is bulk (a whole guest list), so filenames are derived from a
 * content hash of (seed, mapping-version, shape, pixel size, background) — never
 * the raw seed, which may be an email/UUID/`..` or collide — and a manifest maps
 * each seed back to its file(s). Output is deterministic, so re-runs overwrite.
 */

import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { join } from 'node:path'
import { renderLetterfaceSvg } from '../core/render'
import { deriveLetterface } from '../core/seed'
import { isSupportedVersion, MAPPING_VERSION, supportedVersions } from '../core/version'
import type { MappingVersion, Shape } from '../core/types'
import { rasterizeToPng } from './raster'

const SHAPES: readonly Shape[] = ['circle', 'square', 'squircle', 'rounded']
const FORMATS = ['svg', 'png', 'both'] as const
/** Public: the output format for a generation run. */
export type Format = (typeof FORMATS)[number]

/** Upper bounds so a stray `--size`/`--scale` can't drive resvg into an OOM raster. */
const MAX_SIZE = 4096
const MAX_SCALE = 8

/** Resolved options for a generation run. */
export interface CliOptions {
  readonly shape: Shape
  /** Logical size in px; PNG rasterizes at `size * scale`. */
  readonly size: number
  readonly scale: number
  readonly format: Format
  /** Solid background (baked into the SVG). Omit for transparent. */
  readonly background?: string
  /** Flat pastel fill instead of the flare gradient. */
  readonly flat?: boolean
  /** Brand palette (hex): each seed derives its base hue from one. */
  readonly colors?: readonly string[]
  /** Single brand hue lock (0..360). Overrides `colors`. */
  readonly hue?: number
  /** Draw the letter. `false` = face-only. Default true. */
  readonly showInitial?: boolean
  readonly mappingVersion: MappingVersion
  readonly outDir: string
  readonly label?: string
  /** When set, a seed→file manifest is written here (batch mode). */
  readonly manifestPath?: string
}

/** One generated avatar's record. */
export interface ManifestEntry {
  readonly seed: string
  readonly files: { readonly svg?: string; readonly png?: string }
}

/** The result of a generation run. */
export interface GenerateResult {
  readonly entries: readonly ManifestEntry[]
  readonly outDir: string
  readonly manifestPath?: string
}

/**
 * Content hash for a stable, safe filename. Includes every input that changes
 * the pixels so different shapes/sizes/versions never share a file.
 */
export function outputHash(seed: string, options: CliOptions): string {
  const key = [
    seed,
    options.mappingVersion,
    options.shape,
    options.size,
    options.scale,
    options.background ?? 'transparent',
    // Only present when set, so existing default filenames are unchanged.
    ...(options.flat ? ['flat'] : []),
    ...(options.colors ? [`colors:${options.colors.join(',')}`] : []),
    ...(options.hue !== undefined ? [`hue:${options.hue}`] : []),
    ...(options.showInitial === false ? ['no-initial'] : []),
  ].join('\u0000')
  return createHash('sha256').update(key).digest('hex').slice(0, 16)
}

/** Render one seed's canonical SVG at the given options. */
function svgFor(seed: string, options: CliOptions): string {
  return renderLetterfaceSvg({
    seed,
    shape: options.shape,
    size: options.size,
    label: options.label,
    background: options.background,
    flat: options.flat,
    colors: options.colors,
    hue: options.hue,
    showInitial: options.showInitial,
    mappingVersion: options.mappingVersion,
    // Stable per (seed, params) so re-runs are byte-identical.
    idPrefix: `g${outputHash(seed, options)}`,
  })
}

/**
 * Generate SVG/PNG files for every seed and (in batch mode) a manifest.
 * Deterministic: identical inputs overwrite with identical bytes.
 */
export async function generate(seeds: readonly string[], options: CliOptions): Promise<GenerateResult> {
  mkdirSync(options.outDir, { recursive: true })
  const pixelSize = Math.max(1, Math.round(options.size * options.scale))
  const entries: ManifestEntry[] = []

  for (const seed of seeds) {
    const base = `letterface-${outputHash(seed, options)}`
    const files: { svg?: string; png?: string } = {}
    const svg = svgFor(seed, options)

    if (options.format === 'svg' || options.format === 'both') {
      const name = `${base}.svg`
      writeFileSync(join(options.outDir, name), svg, 'utf8')
      files.svg = name
    }
    if (options.format === 'png' || options.format === 'both') {
      const name = `${base}.png`
      writeFileSync(join(options.outDir, name), await rasterizeToPng(svg, pixelSize))
      files.png = name
    }
    entries.push({ seed, files })
  }

  let manifestPath: string | undefined
  if (options.manifestPath) {
    manifestPath = options.manifestPath
    const manifest = {
      mappingVersion: options.mappingVersion,
      options: {
        shape: options.shape,
        size: options.size,
        scale: options.scale,
        format: options.format,
        background: options.background ?? 'transparent',
      },
      entries,
    }
    writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8')
  }

  return { entries, outDir: options.outDir, manifestPath }
}

const HELP = `letterface — deterministic avatar generator

Usage:
  letterface <seed> [options]            Generate one avatar
  letterface --input seeds.txt [options] Batch (one seed per line)
  cat seeds.txt | letterface [options]   Batch via stdin

Options:
  -o, --out <dir>            Output directory (default: letterface-avatars)
      --shape <shape>        circle | square | squircle | rounded (default: squircle)
      --size <px>            Logical size in px (default: 128)
      --scale <n>            PNG pixel-density multiplier (default: 1)
      --format <fmt>         svg | png | both (default: svg)
      --background <color>   Solid background hex, or "transparent" (default)
      --flat                 Flat pastel fill instead of the flare gradient
      --colors <hexes>       Brand palette, comma-separated (e.g. #2a9d8f,#e9c46a)
      --hue <0..360>         Lock every avatar to one brand hue (overrides --colors)
      --no-initial           Face-only: gradient + eyes, no letter
      --mapping-version <n>  Pin the identity mapping version (default: latest)
  -i, --input <file>         Read seeds from a file (one per line)
      --label <text>         Accessible label (single-seed mode)
      --manifest <file>      Manifest path (default: <out>/manifest.json in batch)
  -h, --help                 Show this help
      --version              Print the mapping version
`

/** Parsed CLI invocation (before IO) — a discriminated union on `kind`. */
export type ParsedCli =
  | { readonly kind: 'help' }
  | { readonly kind: 'version' }
  | { readonly kind: 'error'; readonly message: string }
  | {
      readonly kind: 'generate'
      readonly seeds: readonly string[]
      readonly options: CliOptions
      readonly batch: boolean
    }

function fail(message: string): ParsedCli {
  return { kind: 'error', message }
}

/**
 * Parse argv + resolve the seed source into a fully-specified invocation.
 * Pure aside from reading stdin/an input file (so IO errors surface here).
 */
export function parseCli(argv: readonly string[], stdin?: () => string): ParsedCli {
  let values: Record<string, string | boolean | undefined>
  let positionals: string[]
  try {
    const parsed = parseArgs({
      args: [...argv],
      allowPositionals: true,
      options: {
        out: { type: 'string', short: 'o' },
        shape: { type: 'string' },
        size: { type: 'string' },
        scale: { type: 'string' },
        format: { type: 'string' },
        background: { type: 'string' },
        flat: { type: 'boolean' },
        colors: { type: 'string' },
        hue: { type: 'string' },
        'no-initial': { type: 'boolean' },
        'mapping-version': { type: 'string' },
        input: { type: 'string', short: 'i' },
        label: { type: 'string' },
        manifest: { type: 'string' },
        help: { type: 'boolean', short: 'h' },
        version: { type: 'boolean' },
      },
    })
    values = parsed.values
    positionals = parsed.positionals
  } catch (err) {
    return fail(err instanceof Error ? err.message : String(err))
  }

  if (values.help) return { kind: 'help' }
  if (values.version) return { kind: 'version' }

  // --- validate options ---
  const shape = (values.shape as string | undefined) ?? 'squircle'
  if (!SHAPES.includes(shape as Shape)) return fail(`invalid --shape "${shape}" (expected ${SHAPES.join(' | ')})`)

  const size = values.size !== undefined ? Number(values.size) : 128
  if (!Number.isFinite(size) || size <= 0 || size > MAX_SIZE || !Number.isInteger(size))
    return fail(`invalid --size "${values.size}" (expected an integer 1..${MAX_SIZE})`)

  const scale = values.scale !== undefined ? Number(values.scale) : 1
  if (!Number.isFinite(scale) || scale <= 0 || scale > MAX_SCALE)
    return fail(`invalid --scale "${values.scale}" (expected a number 0<n<=${MAX_SCALE})`)

  const format = (values.format as string | undefined) ?? 'svg'
  if (!FORMATS.includes(format as Format)) return fail(`invalid --format "${format}" (expected ${FORMATS.join(' | ')})`)

  const mappingVersion = values['mapping-version'] !== undefined ? Number(values['mapping-version']) : MAPPING_VERSION
  if (!isSupportedVersion(mappingVersion))
    return fail(`unsupported --mapping-version "${values['mapping-version']}" (supported: ${supportedVersions().join(', ')})`)

  const background =
    values.background !== undefined && values.background !== 'transparent'
      ? (values.background as string)
      : undefined
  if (background !== undefined && !/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(background))
    return fail(`invalid --background "${background}" (expected a hex color like #f0f or #ff00aa, or "transparent")`)

  const outDir = (values.out as string | undefined) ?? 'letterface-avatars'

  let colors: string[] | undefined
  if (values.colors !== undefined) {
    colors = (values.colors as string).split(',').map((c) => c.trim()).filter((c) => c.length > 0)
    for (const c of colors) {
      if (!/^#([0-9a-f]{6})$/i.test(c)) return fail(`invalid --colors entry "${c}" (expected 6-digit hex like #2a9d8f)`)
    }
    if (colors.length === 0) colors = undefined
  }

  let hue: number | undefined
  if (values.hue !== undefined) {
    hue = Number(values.hue)
    if (!Number.isFinite(hue) || hue < 0 || hue > 360)
      return fail(`invalid --hue "${values.hue}" (expected a number 0..360)`)
  }

  const showInitial = values['no-initial'] === true ? false : undefined

  // --- resolve seeds ---
  let seeds: string[]
  let batch: boolean
  if (values.input !== undefined) {
    if (positionals.length > 0) return fail('cannot combine positional seeds with --input; choose one seed source')
    let raw: string
    try {
      raw = readFileSync(values.input as string, 'utf8')
    } catch (err) {
      return fail(`cannot read --input "${values.input}": ${err instanceof Error ? err.message : String(err)}`)
    }
    seeds = raw.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length > 0)
    batch = true
  } else if (positionals.length > 0) {
    seeds = positionals
    batch = positionals.length > 1
  } else if (stdin) {
    const raw = stdin()
    seeds = raw.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length > 0)
    batch = true
  } else {
    return { kind: 'help' }
  }

  if (seeds.length === 0) return fail('no seeds to generate (empty input)')

  const manifestPath =
    (values.manifest as string | undefined) ?? (batch ? join(outDir, 'manifest.json') : undefined)

  const options: CliOptions = {
    shape: shape as Shape,
    size,
    scale,
    format: format as Format,
    ...(background !== undefined ? { background } : {}),
    ...(values.flat === true ? { flat: true } : {}),
    ...(colors !== undefined ? { colors } : {}),
    ...(hue !== undefined ? { hue } : {}),
    ...(showInitial === false ? { showInitial: false } : {}),
    mappingVersion: mappingVersion as MappingVersion,
    outDir,
    ...(values.label !== undefined && !batch ? { label: values.label as string } : {}),
    ...(manifestPath !== undefined ? { manifestPath } : {}),
  }

  return { kind: 'generate', seeds, options, batch }
}

/** Read all of stdin synchronously (fd 0). Only called when stdin is piped. */
function readStdin(): string {
  try {
    return readFileSync(0, 'utf8')
  } catch {
    return ''
  }
}

/**
 * CLI entry point. Returns a process exit code. `write`/`writeErr` are injectable
 * for testing; defaults go to stdout/stderr.
 */
export async function run(
  argv: readonly string[] = process.argv.slice(2),
  io: { write?: (s: string) => void; writeErr?: (s: string) => void; stdin?: () => string } = {},
): Promise<number> {
  const write = io.write ?? ((s) => process.stdout.write(s))
  const writeErr = io.writeErr ?? ((s) => process.stderr.write(s))
  const stdinPiped = io.stdin ?? (process.stdin.isTTY ? undefined : readStdin)

  const parsed = parseCli(argv, stdinPiped)

  switch (parsed.kind) {
    case 'help':
      write(HELP)
      return 0
    case 'version':
      write(`letterface mapping version ${MAPPING_VERSION}\n`)
      return 0
    case 'error':
      writeErr(`letterface: ${parsed.message}\n`)
      return 1
    case 'generate': {
      try {
        const result = await generate(parsed.seeds, parsed.options)
        write(
          `letterface: wrote ${result.entries.length} avatar(s) to ${result.outDir}` +
            (result.manifestPath ? ` (manifest: ${result.manifestPath})` : '') +
            '\n',
        )
        return 0
      } catch (err) {
        writeErr(`letterface: ${err instanceof Error ? err.message : String(err)}\n`)
        return 1
      }
    }
  }
}
