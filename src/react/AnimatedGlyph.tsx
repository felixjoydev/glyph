'use client'

/**
 * `<AnimatedGlyph>` (U8 + U9) — the opt-in animated avatar.
 *
 * Resolves effective motion by precedence (reduced-motion > per-instance mode >
 * solo/list context > provider default). When that resolves to `static` — incl.
 * `prefers-reduced-motion` and a runtime flip — it renders the exact static
 * `<Glyph>` (canonical frame, byte-identical, filter-free): a bypass, not a
 * frozen animation (AE5). Otherwise it builds the animated SVG tree from the
 * SAME scene pieces the static path uses, adding CSS-only blink + living-gradient
 * drift.
 *
 * Live-typing transitions (F2/AE4): when the first initial changes, the outgoing
 * and incoming glyphs cross-fade inside one goo (metaball) filter — the letter
 * goo-morph. When only the eye variant changes (same initial), the eyes do a
 * blink-masked swap. Rapid input cancels the in-flight transition and restarts.
 */

import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { deriveGlyph } from '../core/seed'
import { composeGlyph } from '../core/compose'
import { buildGlyphSvgPieces, outlineStroke } from '../core/render'
import { renderEyeShape } from '../assets/eyes'
import { CANONICAL_SIZE } from '../core/geometry'
import type { GlyphDescriptor, Shape } from '../core/types'
import { Glyph, type GlyphProps } from './Glyph'
import { useGlyphDefaults, type GlyphMode } from './GlyphProvider'
import { useGlyphMotion, type GlyphContextMode } from './useGlyphMotion'
import { GLYPH_CLASS, GLYPH_MOTION_CSS } from './motion-css'
import { buildGooFilter, GOO_MORPH_MS, GOO_SWAP_MS } from './goo'

/** Props for {@link AnimatedGlyph}. */
export interface AnimatedGlyphProps extends GlyphProps {
  /** Per-instance mode. Highest priority after reduced-motion. */
  readonly mode?: GlyphMode
  /** Context placement: `solo` animates on interaction, `list` stays static. */
  readonly context?: GlyphContextMode
}

/** An in-flight transition triggered by a seed change. */
interface Transition {
  readonly kind: 'morph' | 'swap'
  readonly id: number
  readonly from: GlyphDescriptor
}

/** An opt-in animated Glyph avatar with reduced-motion + live-typing transitions. */
export function AnimatedGlyph(props: AnimatedGlyphProps): ReactNode {
  const { mode, context, seed, shape, size, label, background, mappingVersion, idPrefix, className, style } = props
  const defaults = useGlyphDefaults()
  const autoId = useId()
  const { effective } = useGlyphMotion({ mode, context })
  const prefix = idPrefix ?? autoId
  const resolvedShape: Shape = shape ?? defaults.shape

  const descriptor = deriveGlyph(seed, mappingVersion)

  // --- transition state (must be declared before any early return) ---
  const prevRef = useRef<GlyphDescriptor>(descriptor)
  const counterRef = useRef(0)
  const [tx, setTx] = useState<Transition | null>(null)

  useEffect(() => {
    const prev = prevRef.current
    prevRef.current = descriptor
    if (effective === 'static') {
      setTx(null)
      return
    }
    const letterChanged = prev.letter !== descriptor.letter
    const eyeChanged = !letterChanged && prev.eyeVariant !== descriptor.eyeVariant
    if (!letterChanged && !eyeChanged) {
      // Gradient-only change (the living gradient handles it) or a mode flip:
      // settle any in-flight transition so a stale goo/morph never strands.
      setTx(null)
      return
    }

    const id = (counterRef.current += 1)
    setTx({ kind: letterChanged ? 'morph' : 'swap', id, from: prev })
    const ms = letterChanged ? GOO_MORPH_MS : GOO_SWAP_MS
    const timer = setTimeout(() => {
      setTx((cur) => (cur && cur.id === id ? null : cur)) // settle only the latest
    }, ms)
    return () => clearTimeout(timer) // interrupt an in-flight transition
    // seed (via mappingVersion) fully determines the descriptor; effective gates it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seed, mappingVersion, effective])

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

  const scene = composeGlyph(descriptor, { shape: resolvedShape })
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

  const rootAttrs: Record<string, string | number> = { ...pieces.attributes }
  if (interactive) delete rootAttrs['aria-hidden']

  const outlineProps = outline
    ? {
        stroke: outlineStroke(outline).color,
        strokeWidth: outlineStroke(outline).width,
        strokeOpacity: outlineStroke(outline).opacity,
        strokeLinejoin: 'round' as const,
        paintOrder: 'stroke' as const,
      }
    : {}

  const morphing = tx?.kind === 'morph'
  const swapping = tx?.kind === 'swap'
  // Derive the goo id from the already-sanitized clip id so a caller-supplied
  // idPrefix can't inject markup through the goo filter def.
  const gooId = `${pieces.clipId.replace(/-clip$/, '')}-goo`
  const fromScene = morphing ? composeGlyph(tx.from, { shape: resolvedShape }) : null

  const eyeGroups = (swap: boolean): ReactNode =>
    eyes.centers.map((c, i) => (
      <g key={i} transform={`translate(${c.x} ${c.y})`}>
        <g
          className={swap ? GLYPH_CLASS.eyeSwap : GLYPH_CLASS.eye}
          dangerouslySetInnerHTML={{ __html: renderEyeShape(eyes.variant, eyes.scale) }}
        />
      </g>
    ))

  return (
    <svg {...rootAttrs} className={rootClass} style={style} {...(interactive ? { tabIndex: 0 } : {})}>
      <style dangerouslySetInnerHTML={{ __html: GLYPH_MOTION_CSS }} />
      {label ? <title>{label}</title> : null}
      <defs dangerouslySetInnerHTML={{ __html: pieces.defs + (morphing ? buildGooFilter(gooId) : '') }} />
      {background ? <rect width={CANONICAL_SIZE} height={CANONICAL_SIZE} fill={background} /> : null}
      <g clipPath={`url(#${pieces.clipId})`}>
        <g dangerouslySetInnerHTML={{ __html: pieces.backdropRect + pieces.washRect }} />
        <g className={GLYPH_CLASS.flare} dangerouslySetInnerHTML={{ __html: pieces.flareRects }} />
        <g dangerouslySetInnerHTML={{ __html: pieces.shadeRect }} />
      </g>

      {morphing && fromScene ? (
        <>
          <g fill="#ffffff" filter={`url(#${gooId})`}>
            <g transform={fromScene.mark.transform}>
              <g className={GLYPH_CLASS.morphOut}>
                <path d={fromScene.mark.path} fillRule={fromScene.mark.fillRule} />
              </g>
            </g>
            <g transform={mark.transform}>
              <g className={GLYPH_CLASS.morphIn}>
                <path d={mark.path} fillRule={mark.fillRule} />
              </g>
            </g>
          </g>
          <g fill="#ffffff" {...outlineProps}>
            {eyeGroups(false)}
          </g>
        </>
      ) : (
        <g fill="#ffffff" {...outlineProps}>
          <path d={mark.path} transform={mark.transform} fillRule={mark.fillRule} />
          {eyeGroups(Boolean(swapping))}
        </g>
      )}
    </svg>
  )
}
