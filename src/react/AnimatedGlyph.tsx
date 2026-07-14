'use client'

/**
 * `<AnimatedGlyph>` (U8) — the opt-in animated avatar.
 *
 * Resolves its effective motion by precedence (reduced-motion > per-instance
 * mode > solo/list context > provider default). When that resolves to `static`
 * — including under `prefers-reduced-motion` and on a runtime flip — it renders
 * the exact static `<Glyph>` (the canonical frame, byte-identical to the CLI):
 * a bypass, not a frozen animation (AE5). Otherwise it builds the animated SVG
 * tree from the SAME scene pieces the static path uses, adding CSS-driven blink
 * + living-gradient drift (no per-frame JS). The goo letter-morph and eye-swap
 * layer on in U9.
 */

import { useId, type ReactNode } from 'react'
import { deriveGlyph } from '../core/seed'
import { composeGlyph } from '../core/compose'
import { buildGlyphSvgPieces } from '../core/render'
import { renderEyeShape } from '../assets/eyes'
import { CANONICAL_SIZE } from '../core/geometry'
import { Glyph, type GlyphProps } from './Glyph'
import { useGlyphDefaults, type GlyphMode } from './GlyphProvider'
import { useGlyphMotion, type GlyphContextMode } from './useGlyphMotion'
import { GLYPH_CLASS, GLYPH_MOTION_CSS } from './motion-css'

/** Props for {@link AnimatedGlyph}. */
export interface AnimatedGlyphProps extends GlyphProps {
  /** Per-instance mode. Highest priority after reduced-motion. */
  readonly mode?: GlyphMode
  /** Context placement: `solo` animates on interaction, `list` stays static. */
  readonly context?: GlyphContextMode
}

/** An opt-in animated Glyph avatar with reduced-motion + mode resolution. */
export function AnimatedGlyph(props: AnimatedGlyphProps): ReactNode {
  const { mode, context, seed, shape, size, label, background, mappingVersion, idPrefix, className, style } = props
  const defaults = useGlyphDefaults()
  const autoId = useId()
  const { effective } = useGlyphMotion({ mode, context })
  const prefix = idPrefix ?? autoId

  // Static / reduced-motion → the exact canonical frame (bypass, not freeze).
  if (effective === 'static') {
    return (
      <Glyph
        seed={seed}
        shape={shape}
        size={size}
        label={label}
        background={background}
        mappingVersion={mappingVersion}
        idPrefix={prefix}
        className={className}
        style={style}
      />
    )
  }

  const descriptor = deriveGlyph(seed, mappingVersion)
  const scene = composeGlyph(descriptor, { shape: shape ?? defaults.shape })
  const pieces = buildGlyphSvgPieces(scene, {
    size,
    label,
    idPrefix: prefix,
    ...(background !== undefined ? { background } : {}),
  })
  const { eyes, mark, outline } = scene

  const interactive = effective === 'interactive'
  const rootClass = [GLYPH_CLASS.root, interactive ? GLYPH_CLASS.interactive : GLYPH_CLASS.ambient, className]
    .filter(Boolean)
    .join(' ')

  // Root attributes: reuse the shared set; make interactive instances focusable
  // so keyboard and touch users can trigger the animation (R13).
  const rootAttrs: Record<string, string | number> = { ...pieces.attributes }
  if (interactive) {
    delete rootAttrs['aria-hidden']
  }

  const outlineProps = outline
    ? {
        stroke: outline.color,
        strokeWidth: outline.widthRatio * CANONICAL_SIZE,
        strokeOpacity: outline.opacity,
        strokeLinejoin: 'round' as const,
        paintOrder: 'stroke' as const,
      }
    : {}

  return (
    <svg
      {...rootAttrs}
      className={rootClass}
      style={style}
      {...(interactive ? { tabIndex: 0 } : {})}
    >
      <style dangerouslySetInnerHTML={{ __html: GLYPH_MOTION_CSS }} />
      {label ? <title>{label}</title> : null}
      <defs dangerouslySetInnerHTML={{ __html: pieces.defs }} />
      {background ? <rect width={CANONICAL_SIZE} height={CANONICAL_SIZE} fill={background} /> : null}
      <g clipPath={`url(#${pieces.clipId})`}>
        <g dangerouslySetInnerHTML={{ __html: pieces.backdropRect + pieces.washRect }} />
        <g className={GLYPH_CLASS.flare} dangerouslySetInnerHTML={{ __html: pieces.flareRects }} />
        <g dangerouslySetInnerHTML={{ __html: pieces.shadeRect }} />
      </g>
      <g fill="#ffffff" {...outlineProps}>
        <path d={mark.path} transform={mark.transform} fillRule={mark.fillRule} />
        {eyes.centers.map((c, i) => (
          <g key={i} transform={`translate(${c.x} ${c.y})`}>
            <g
              className={GLYPH_CLASS.eye}
              dangerouslySetInnerHTML={{ __html: renderEyeShape(eyes.variant, eyes.scale) }}
            />
          </g>
        ))}
      </g>
    </svg>
  )
}
