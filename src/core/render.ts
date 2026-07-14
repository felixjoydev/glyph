/**
 * Static SVG renderer (U5) — the canonical frame and single identity source.
 *
 * Assembles a composed scene into the deterministic **canonical static frame**
 * (open eyes at the neutral anchor, gradient phase 0). This exact frame is the
 * F1 fallback, the reduced-motion frame, and what the CLI rasterizes — all three
 * derive from this one byte-identical SVG source per seed (AE1/AE5/F3).
 *
 * Output invariants (the determinism + portability contract):
 *   - integer viewBox, snapped coordinates, sRGB hex only (never `oklch(`)
 *   - vector paths, never `<text>` (font-independent raster)
 *   - filter-free (the goo lives only in the opt-in animated layer)
 *   - SSR-stable ids via `idPrefix`; accessible via `label` (R21)
 */

import { num } from './format'
import type { GlyphScene } from './compose'
import { composeGlyph } from './compose'
import { deriveGlyph } from './seed'
import { CANONICAL_SIZE, shapeClip } from './geometry'
import { renderEyeShape } from '../assets/eyes'
import { MAPPING_VERSION } from './version'
import type { MappingVersion, Shape } from './types'
import type { LinearWash, PaletteStop, RadialFlare } from './palette'

/** Options for rendering a glyph to SVG. */
export interface RenderOptions {
  /** The seed (name / email / id). Empty/invalid → the neutral placeholder. */
  readonly seed: string | null | undefined
  /** Frame shape (default squircle). */
  readonly shape?: Shape
  /** Rendered pixel size (width = height). Default 128. The viewBox stays 100. */
  readonly size?: number
  /** Accessible name → `role="img"` + `aria-label` + `<title>`. Absent → `aria-hidden`. */
  readonly label?: string
  /** Namespace for gradient/clip ids (SSR-stable). Defaults to a per-seed hash. */
  readonly idPrefix?: string
  /** Mapping version to resolve against (default latest). */
  readonly mappingVersion?: MappingVersion
  /** Optional solid background painted behind the shape (e.g. for opaque exports). */
  readonly background?: string
}

/** A rendered glyph split for both string and React (SSR-safe) consumption. */
export interface RenderedGlyph {
  /** Root `<svg>` attributes (valid as both serialized SVG and React props). */
  readonly attributes: Readonly<Record<string, string | number>>
  /** The inner markup (defs + body) — an SSR-safe SVG string. */
  readonly markup: string
}

const XML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
}

function escapeXml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => XML_ESCAPES[c]!)
}

/** Sanitize a caller-supplied id prefix to attribute-safe characters. */
function sanitizeId(prefix: string): string {
  const cleaned = prefix.replace(/[^A-Za-z0-9_-]/g, '-')
  return cleaned.length > 0 ? cleaned : 'glyph'
}

function stopMarkup(s: PaletteStop): string {
  const op = s.opacity < 1 ? ` stop-opacity="${num(s.opacity)}"` : ''
  return `<stop offset="${num(s.offset)}" stop-color="${s.color}"${op}/>`
}

function linearDefs(id: string, wash: LinearWash): string {
  const rad = (wash.angleDeg * Math.PI) / 180
  const dx = Math.cos(rad) * 0.5
  const dy = Math.sin(rad) * 0.5
  const x1 = num(0.5 - dx)
  const y1 = num(0.5 - dy)
  const x2 = num(0.5 + dx)
  const y2 = num(0.5 + dy)
  return (
    `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">` +
    wash.stops.map(stopMarkup).join('') +
    `</linearGradient>`
  )
}

function radialDefs(id: string, flare: RadialFlare): string {
  return (
    `<radialGradient id="${id}" cx="${num(flare.cx)}" cy="${num(flare.cy)}" r="${num(flare.r)}">` +
    flare.stops.map(stopMarkup).join('') +
    `</radialGradient>`
  )
}

/** Render one eye group (fragment translated to a center). */
function eyeGroup(variant: string, scale: number, c: { x: number; y: number }): string {
  return `<g transform="translate(${num(c.x)} ${num(c.y)})">${renderEyeShape(variant, scale)}</g>`
}

/** Build the inner markup + root attributes for a composed scene. */
export function renderScene(
  scene: GlyphScene,
  opts: { size?: number; label?: string; idPrefix: string; background?: string },
): RenderedGlyph {
  const size = opts.size ?? 128
  const p = sanitizeId(opts.idPrefix)
  const { palette, eyes, mark, outline } = scene

  const clipId = `${p}-clip`
  const washId = `${p}-wash`
  const shadeId = `${p}-shade`
  const flareIds = palette.flares.map((_, i) => `${p}-flare${i}`)

  // --- defs ---
  const defs =
    `<clipPath id="${clipId}">${shapeClip(scene.shape, CANONICAL_SIZE)}</clipPath>` +
    linearDefs(washId, palette.wash) +
    palette.flares.map((f, i) => radialDefs(flareIds[i]!, f)).join('') +
    radialDefs(shadeId, palette.markShade)

  // --- background gradient stack (clipped to the frame shape) ---
  const full = `width="${num(CANONICAL_SIZE)}" height="${num(CANONICAL_SIZE)}"`
  const bgLayers =
    `<rect ${full} fill="${palette.backdrop}"/>` +
    `<rect ${full} fill="url(#${washId})"/>` +
    flareIds.map((id) => `<rect ${full} fill="url(#${id})"/>`).join('') +
    `<rect ${full} fill="url(#${shadeId})"/>`
  const frame = `<g clip-path="url(#${clipId})">${bgLayers}</g>`

  // --- the white mark + eyes (unclipped; always inside the safe circle) ---
  const outlineAttrs = outline
    ? ` stroke="${outline.color}" stroke-width="${num(outline.widthRatio * CANONICAL_SIZE)}"` +
      ` stroke-opacity="${num(outline.opacity)}" stroke-linejoin="round" paint-order="stroke"`
    : ''
  const markPath = `<path d="${mark.path}" transform="${mark.transform}" fill-rule="${mark.fillRule}"/>`
  const eyePair =
    eyeGroup(eyes.variant, eyes.scale, eyes.centers[0]) +
    eyeGroup(eyes.variant, eyes.scale, eyes.centers[1])
  const markGroup = `<g fill="#ffffff"${outlineAttrs}>${markPath}${eyePair}</g>`

  const bg = opts.background ? `<rect ${full} fill="${opts.background}"/>` : ''
  const title = opts.label ? `<title>${escapeXml(opts.label)}</title>` : ''

  const markup = `<defs>${defs}</defs>${title}${bg}${frame}${markGroup}`

  const attributes: Record<string, string | number> = {
    xmlns: 'http://www.w3.org/2000/svg',
    viewBox: `0 0 ${CANONICAL_SIZE} ${CANONICAL_SIZE}`,
    width: size,
    height: size,
  }
  if (opts.label) {
    attributes.role = 'img'
    attributes['aria-label'] = opts.label
  } else {
    attributes['aria-hidden'] = 'true'
  }

  return { attributes, markup }
}

/** Serialize root attributes into an attribute string (XML-escaped values). */
function serializeAttributes(attributes: Readonly<Record<string, string | number>>): string {
  return Object.entries(attributes)
    .map(([k, v]) => `${k}="${escapeXml(String(v))}"`)
    .join(' ')
}

/** Serialize a rendered glyph into a full `<svg>…</svg>` string. */
export function serializeGlyph(rendered: RenderedGlyph): string {
  return `<svg ${serializeAttributes(rendered.attributes)}>${rendered.markup}</svg>`
}

/**
 * Resolve a seed and render its canonical static frame to a rendered-glyph
 * (attributes + markup). The main entry for the React static wrapper and CLI.
 */
export function renderGlyph(opts: RenderOptions): RenderedGlyph {
  const descriptor = deriveGlyph(opts.seed, opts.mappingVersion ?? MAPPING_VERSION)
  const scene = composeGlyph(descriptor, { shape: opts.shape })
  const idPrefix = opts.idPrefix ?? `glyph-${descriptor.hash.toString(36)}`
  return renderScene(scene, {
    size: opts.size,
    label: opts.label,
    idPrefix,
    background: opts.background,
  })
}

/** Resolve a seed and render its canonical static frame to a full SVG string. */
export function renderGlyphSvg(opts: RenderOptions): string {
  return serializeGlyph(renderGlyph(opts))
}
