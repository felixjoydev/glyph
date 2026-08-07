/**
 * Asset build step (U4).
 *
 * Compiles the author's hand-authored letterform SVGs in `assets/letterforms/`
 * into the typed path/anchor data the core ships (`src/assets/letterforms.ts`).
 *
 * The author SVGs each have their own natural viewBox and a black fill; this
 * script extracts each path's `d`, computes a bounding box (in the SVG's own
 * coordinate space), and emits raw normalized data. Placement into the canonical
 * tile and the default eye-anchor are computed at render time by `geometry.ts`,
 * so layout constants stay tunable without regenerating assets.
 *
 * Eye shapes are hand-authored directly in `src/assets/eyes.ts` (not generated).
 *
 * Run: `npm run build:assets`
 */

import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..')
const LETTERFORMS_DIR = join(root, 'assets/letterforms')
const OUT_FILE = join(root, 'src/assets/letterforms.ts')

interface Bounds {
  minX: number
  minY: number
  maxX: number
  maxY: number
}

/** Extend a bounds accumulator by a point. */
function extend(b: Bounds, x: number, y: number): void {
  if (x < b.minX) b.minX = x
  if (y < b.minY) b.minY = y
  if (x > b.maxX) b.maxX = x
  if (y > b.maxY) b.maxY = y
}

const NUM = /[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/g

/**
 * Compute a bounding box for an SVG path `d`. For the commands in the author art
 * (M/L/H/V/C/Z, absolute) it includes bezier control points — a safe superset of
 * the true curve bounds, so the letterface is never clipped. Relative variants and
 * Q/S/T are handled defensively; A (elliptical arc) currently extends by the
 * endpoint only, which is NOT a guaranteed superset for a bulging arc — none of
 * the shipped letterforms use arcs, so add true arc-extrema bounds before
 * introducing an arc-based letterface.
 */
function pathBounds(d: string): Bounds {
  const b: Bounds = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity }
  let cx = 0
  let cy = 0
  let startX = 0
  let startY = 0

  const cmdRe = /([a-zA-Z])([^a-zA-Z]*)/g
  let match: RegExpExecArray | null
  while ((match = cmdRe.exec(d)) !== null) {
    const code = match[1]!
    const nums = (match[2]!.match(NUM) ?? []).map(Number)
    const rel = code === code.toLowerCase()
    const up = code.toUpperCase()
    let i = 0

    const rx = (v: number): number => (rel ? cx + v : v)
    const ry = (v: number): number => (rel ? cy + v : v)

    switch (up) {
      case 'M':
        while (i + 2 <= nums.length) {
          cx = rx(nums[i]!)
          cy = ry(nums[i + 1]!)
          extend(b, cx, cy)
          if (i === 0) {
            startX = cx
            startY = cy
          }
          i += 2
        }
        break
      case 'L':
        while (i + 2 <= nums.length) {
          cx = rx(nums[i]!)
          cy = ry(nums[i + 1]!)
          extend(b, cx, cy)
          i += 2
        }
        break
      case 'H':
        for (; i < nums.length; i++) {
          cx = rel ? cx + nums[i]! : nums[i]!
          extend(b, cx, cy)
        }
        break
      case 'V':
        for (; i < nums.length; i++) {
          cy = rel ? cy + nums[i]! : nums[i]!
          extend(b, cx, cy)
        }
        break
      case 'C':
        while (i + 5 <= nums.length - 1) {
          extend(b, rx(nums[i]!), ry(nums[i + 1]!))
          extend(b, rx(nums[i + 2]!), ry(nums[i + 3]!))
          cx = rx(nums[i + 4]!)
          cy = ry(nums[i + 5]!)
          extend(b, cx, cy)
          i += 6
        }
        break
      case 'S':
      case 'Q':
        while (i + 3 <= nums.length - 1) {
          extend(b, rx(nums[i]!), ry(nums[i + 1]!))
          cx = rx(nums[i + 2]!)
          cy = ry(nums[i + 3]!)
          extend(b, cx, cy)
          i += 4
        }
        break
      case 'T':
        while (i + 1 <= nums.length - 1) {
          cx = rx(nums[i]!)
          cy = ry(nums[i + 1]!)
          extend(b, cx, cy)
          i += 2
        }
        break
      case 'A':
        while (i + 6 <= nums.length - 1) {
          cx = rel ? cx + nums[i + 5]! : nums[i + 5]!
          cy = rel ? cy + nums[i + 6]! : nums[i + 6]!
          extend(b, cx, cy)
          i += 7
        }
        break
      case 'Z':
        cx = startX
        cy = startY
        break
      default:
        break
    }
  }
  return b
}

/** Extract every `d="..."` from an SVG and concatenate (letterfaces are single-path). */
function extractPathD(svg: string): string {
  const ds: string[] = []
  const re = /\bd="([^"]*)"/g
  let m: RegExpExecArray | null
  while ((m = re.exec(svg)) !== null) ds.push(m[1]!.trim())
  return ds.join(' ')
}

/** Parse the source viewBox `w h` (falls back to width/height attrs). */
function extractViewBox(svg: string): [number, number] {
  const vb = /viewBox="([^"]*)"/.exec(svg)
  if (vb) {
    const parts = vb[1]!.trim().split(/[\s,]+/).map(Number)
    if (parts.length === 4) return [parts[2]!, parts[3]!]
  }
  const w = /\bwidth="([\d.]+)"/.exec(svg)
  const h = /\bheight="([\d.]+)"/.exec(svg)
  return [w ? Number(w[1]) : 100, h ? Number(h[1]) : 100]
}

function round(n: number): number {
  return Math.round(n * 1000) / 1000
}

function main(): void {
  const files = readdirSync(LETTERFORMS_DIR)
    .filter((f) => /^[a-z]\.svg$/.test(f))
    .sort()

  if (files.length === 0) {
    throw new Error(`letterface build-assets: no letterform SVGs found in ${LETTERFORMS_DIR}`)
  }

  const entries: string[] = []
  for (const file of files) {
    const key = file[0]!
    const svg = readFileSync(join(LETTERFORMS_DIR, file), 'utf8')
    const d = extractPathD(svg)
    if (d === '') throw new Error(`letterface build-assets: no path data in ${file}`)
    const [vw, vh] = extractViewBox(svg)
    const b = pathBounds(d)
    const bbox = {
      x: round(b.minX),
      y: round(b.minY),
      width: round(b.maxX - b.minX),
      height: round(b.maxY - b.minY),
    }
    entries.push(
      `  ${key}: {\n` +
        `    key: '${key}',\n` +
        `    path: ${JSON.stringify(d)},\n` +
        `    viewBox: [${round(vw)}, ${round(vh)}],\n` +
        `    bbox: { x: ${bbox.x}, y: ${bbox.y}, width: ${bbox.width}, height: ${bbox.height} },\n` +
        `  },`,
    )
  }

  const out = `/**
 * GENERATED by scripts/build-assets.ts — do not edit by hand.
 * Source: assets/letterforms/*.svg (author's hand-authored A–Z letterfaces).
 * Regenerate: npm run build:assets
 *
 * Raw normalized letterform data. Placement into the canonical tile and the
 * default eye-anchor are computed at render time in src/core/geometry.ts.
 */

/** One letterform: its original path + source viewBox + tight-ish bbox. */
export interface LetterformData {
  /** Lowercase a–z key. */
  readonly key: string
  /** The original SVG path \`d\` (unchanged; placed via a transform at render time). */
  readonly path: string
  /** Source viewBox size [width, height] in the letterface's own coordinate space. */
  readonly viewBox: readonly [number, number]
  /** Bounding box of the path in the letterface's own coordinate space. */
  readonly bbox: { readonly x: number; readonly y: number; readonly width: number; readonly height: number }
  /** Optional author-supplied eye-anchor in canonical tile coords (R20); computed by default when absent. */
  readonly anchor?: { readonly cx: number; readonly cy: number; readonly spacing: number; readonly scale: number }
}

export const LETTERFORMS: Readonly<Record<string, LetterformData>> = {
${entries.join('\n')}
}

/** The letterform keys present in this asset set. */
export const LETTERFORM_KEYS: readonly string[] = Object.keys(LETTERFORMS)
`

  writeFileSync(OUT_FILE, out, 'utf8')
  // eslint-disable-next-line no-console
  console.log(`letterface build-assets: wrote ${files.length} letterforms -> ${OUT_FILE}`)
}

main()
