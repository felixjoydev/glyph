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
import type { LetterfaceScene, SceneEyes } from './compose'
import { composeLetterface } from './compose'
import { deriveLetterface } from './seed'
import { CANONICAL_SIZE, shapeClip } from './geometry'
import { renderEyeShape } from '../assets/eyes'
import { MAPPING_VERSION } from './version'
import type { MappingVersion, Shape } from './types'
import type { LinearWash, OutlineTreatment, PaletteStop, RadialFlare } from './palette'

/** Options for rendering a letterface to SVG. */
export interface RenderOptions {
  /** The seed (name / email / id). Empty/invalid → the neutral placeholder. */
  readonly seed: string | null | undefined
  /** Frame shape (default squircle). */
  readonly shape?: Shape
  /** Rendered pixel size (width = height). Default 128. The viewBox stays 100. */
  readonly size?: number
  /** Accessible name → `role="img"` + `aria-label` + `<title>`. Absent → `aria-hidden`. */
  readonly label?: string
  /**
   * Namespace for gradient/clip ids (SSR-stable). Defaults to a per-seed hash,
   * so rendering the SAME seed more than once in a single document yields
   * duplicate ids (harmless — the gradients are identical); pass a distinct
   * `idPrefix` per instance when that matters. The React `<Letterface>` uses `useId`.
   */
  readonly idPrefix?: string
  /** Mapping version to resolve against (default latest). */
  readonly mappingVersion?: MappingVersion
  /** Optional solid background painted behind the shape (e.g. for opaque exports). */
  readonly background?: string
  /**
   * Fill the frame with a single flat pastel instead of the flare gradient.
   * The solid tone is the palette's contrast-targeted core, so the white mark
   * stays legible. Default `false` (the living flare gradient).
   */
  readonly flat?: boolean
  /**
   * Brand palette (hex): each seed derives its base hue from one of these, so
   * avatars stay on-brand yet distinct. Omit for the auto seed-derived colors.
   */
  readonly colors?: readonly string[]
  /** Lock every avatar to a single brand hue (0..360). Overrides `colors`. */
  readonly hue?: number
  /** Draw the letter. `false` = face-only (gradient + eyes). Default true. */
  readonly showInitial?: boolean
}

/** A rendered letterface split for both string and React (SSR-safe) consumption. */
export interface RenderedLetterface {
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
  return cleaned.length > 0 ? cleaned : 'letterface'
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

/**
 * The white-mark outline as concrete stroke values — the single source shared by
 * the static string path and the animated JSX path, so the two never drift (R7).
 */
export function outlineStroke(outline: OutlineTreatment): {
  readonly color: string
  readonly width: number
  readonly opacity: number
} {
  return { color: outline.color, width: outline.widthRatio * CANONICAL_SIZE, opacity: outline.opacity }
}

const FULL_RECT = `width="${num(CANONICAL_SIZE)}" height="${num(CANONICAL_SIZE)}"`

/**
 * The decomposed SVG pieces of a scene — the single source of truth shared by
 * the static string renderer and the animated React tree (U8), so both stay
 * visually identical. Ids are namespaced by `idPrefix`.
 */
export interface LetterfaceSvgPieces {
  readonly attributes: Readonly<Record<string, string | number>>
  readonly clipId: string
  /** `<defs>` inner: clipPath + all gradients. */
  readonly defs: string
  /** Optional full-tile background rect (empty when transparent). */
  readonly backgroundRect: string
  /** The deepest solid backdrop rect (clipped to the frame). */
  readonly backdropRect: string
  /** The linear wash rect. */
  readonly washRect: string
  /** The radial flare glow rects (the "living gradient" group content). */
  readonly flareRects: string
  /** The center-deepening shade rect. */
  readonly shadeRect: string
  /** Attributes for the mark `<g>` (fill + optional outline). */
  readonly markGroupAttributes: string
  /** The mark fill color (`#ffffff` for gradient; a dark tonal hue for flat). */
  readonly markFill: string
  /** The mark `<path>` (letter or placeholder). */
  readonly markPath: string
  /** Eye placement, for building (optionally animated) eye groups. */
  readonly eyes: SceneEyes
  /** `<title>` element when labeled, else empty. */
  readonly title: string
}

/** Build the shared SVG pieces + root attributes for a composed scene. */
export function buildLetterfaceSvgPieces(
  scene: LetterfaceScene,
  opts: { size?: number; label?: string; idPrefix: string; background?: string; flat?: boolean },
): LetterfaceSvgPieces {
  const size = opts.size ?? 128
  const flat = opts.flat === true
  const p = sanitizeId(opts.idPrefix)
  const { palette, eyes, mark, outline } = scene

  const clipId = `${p}-clip`
  const washId = `${p}-wash`
  const shadeId = `${p}-shade`
  const flareIds = palette.flares.map((_, i) => `${p}-flare${i}`)

  // Flat mode paints only the solid backdrop (the palette's core pastel), so the
  // gradient defs are omitted entirely — just the clip path remains.
  const defs = flat
    ? `<clipPath id="${clipId}">${shapeClip(scene.shape, CANONICAL_SIZE)}</clipPath>`
    : `<clipPath id="${clipId}">${shapeClip(scene.shape, CANONICAL_SIZE)}</clipPath>` +
      linearDefs(washId, palette.wash) +
      palette.flares.map((f, i) => radialDefs(flareIds[i]!, f)).join('') +
      radialDefs(shadeId, palette.markShade)

  // Both variants use a dark tonal mark of the seed hue (deep enough to read on
  // the light fill/gradient); the outline treatment is only for a white mark.
  const markFill = flat ? palette.flatMark : palette.gradientMark
  let outlineAttrs = ''
  if (outline && !flat) {
    const s = outlineStroke(outline)
    outlineAttrs =
      ` stroke="${s.color}" stroke-width="${num(s.width)}"` +
      ` stroke-opacity="${num(s.opacity)}" stroke-linejoin="round" paint-order="stroke"`
  }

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

  return {
    attributes,
    clipId,
    defs,
    backgroundRect: opts.background ? `<rect ${FULL_RECT} fill="${escapeXml(opts.background)}"/>` : '',
    backdropRect: `<rect ${FULL_RECT} fill="${flat ? palette.flatFill : palette.backdrop}"/>`,
    washRect: flat ? '' : `<rect ${FULL_RECT} fill="url(#${washId})"/>`,
    flareRects: flat ? '' : flareIds.map((id) => `<rect ${FULL_RECT} fill="url(#${id})"/>`).join(''),
    shadeRect: flat ? '' : `<rect ${FULL_RECT} fill="url(#${shadeId})"/>`,
    markGroupAttributes: ` fill="${markFill}"${outlineAttrs}`,
    markFill,
    markPath: scene.showInitial
      ? `<path d="${mark.path}" transform="${mark.transform}" fill-rule="${mark.fillRule}"/>`
      : '',
    eyes,
    title: opts.label ? `<title>${escapeXml(opts.label)}</title>` : '',
  }
}

/** Build the inner markup + root attributes for a composed scene (static frame). */
export function renderScene(
  scene: LetterfaceScene,
  opts: { size?: number; label?: string; idPrefix: string; background?: string; flat?: boolean },
): RenderedLetterface {
  const pieces = buildLetterfaceSvgPieces(scene, opts)
  const eyePair =
    eyeGroup(pieces.eyes.variant, pieces.eyes.scale, pieces.eyes.centers[0]) +
    eyeGroup(pieces.eyes.variant, pieces.eyes.scale, pieces.eyes.centers[1])
  const frame =
    `<g clip-path="url(#${pieces.clipId})">` +
    pieces.backdropRect +
    pieces.washRect +
    pieces.flareRects +
    pieces.shadeRect +
    `</g>`
  const markGroup = `<g${pieces.markGroupAttributes}>${pieces.markPath}${eyePair}</g>`
  const markup = `<defs>${pieces.defs}</defs>${pieces.title}${pieces.backgroundRect}${frame}${markGroup}`
  return { attributes: pieces.attributes, markup }
}

/** Serialize root attributes into an attribute string (XML-escaped values). */
function serializeAttributes(attributes: Readonly<Record<string, string | number>>): string {
  return Object.entries(attributes)
    .map(([k, v]) => `${k}="${escapeXml(String(v))}"`)
    .join(' ')
}

/** Serialize a rendered letterface into a full `<svg>…</svg>` string. */
export function serializeLetterface(rendered: RenderedLetterface): string {
  return `<svg ${serializeAttributes(rendered.attributes)}>${rendered.markup}</svg>`
}

/**
 * Resolve a seed and render its canonical static frame to a rendered-letterface
 * (attributes + markup). The main entry for the React static wrapper and CLI.
 */
export function renderLetterface(opts: RenderOptions): RenderedLetterface {
  const descriptor = deriveLetterface(opts.seed, opts.mappingVersion ?? MAPPING_VERSION)
  const scene = composeLetterface(descriptor, {
    shape: opts.shape,
    colors: opts.colors,
    hue: opts.hue,
    showInitial: opts.showInitial,
  })
  const idPrefix = opts.idPrefix ?? `letterface-${descriptor.hash.toString(36)}`
  return renderScene(scene, {
    size: opts.size,
    label: opts.label,
    idPrefix,
    background: opts.background,
    flat: opts.flat,
  })
}

/** Resolve a seed and render its canonical static frame to a full SVG string. */
export function renderLetterfaceSvg(opts: RenderOptions): string {
  return serializeLetterface(renderLetterface(opts))
}

/**
 * Render a seed to a `data:image/svg+xml,…` URI for direct use in `<img src>` or
 * CSS `url()`. UTF-8 percent-encoded (not base64) so it stays small and readable.
 */
export function letterfaceDataUri(opts: RenderOptions): string {
  return `data:image/svg+xml,${encodeURIComponent(renderLetterfaceSvg(opts))}`
}
