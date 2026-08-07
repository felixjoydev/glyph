'use client'

/**
 * `<AnimatedLetterface>` (U8 + U9) — the opt-in animated avatar.
 *
 * Resolves effective motion by precedence (reduced-motion > per-instance mode >
 * solo/list context > provider default). When that resolves to `static` — incl.
 * `prefers-reduced-motion` and a runtime flip — it renders the exact static
 * `<Letterface>` (canonical frame, byte-identical, filter-free): a bypass, not a
 * frozen animation (AE5). Otherwise it builds the animated SVG tree from the
 * SAME scene pieces the static path uses, adding CSS-only blink + living-gradient
 * drift.
 *
 * Live-typing transitions (F2/AE4): when the first initial changes, the outgoing
 * and incoming letterfaces cross-fade inside one goo (metaball) filter — the letter
 * goo-morph. When only the eye variant changes (same initial), the eyes do a
 * blink-masked swap. Rapid input cancels the in-flight transition and restarts.
 */

import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { deriveLetterface } from '../core/seed'
import { composeLetterface } from '../core/compose'
import { buildLetterfaceSvgPieces, outlineStroke } from '../core/render'
import { renderEyeShape } from '../assets/eyes'
import { CANONICAL_SIZE } from '../core/geometry'
import type { LetterfaceDescriptor, Shape } from '../core/types'
import { Letterface, type LetterfaceProps } from './Letterface'
import { useLetterfaceDefaults, type LetterfaceMode } from './LetterfaceProvider'
import { useLetterfaceMotion, type LetterfaceContextMode } from './useLetterfaceMotion'
import { LETTERFACE_CLASS, LETTERFACE_MOTION_CSS } from './motion-css'
import { buildGooFilter, GOO_MORPH_MS, GOO_SWAP_MS } from './goo'

// In-frame perspective tuning (canonical viewBox units; the viewBox is 100 wide).
// Everything below stays INSIDE the tile, so the avatar never paints outside its
// declared box — no ancestor `overflow:hidden` can crop it. The whole face
// parallax-shifts toward the cursor and foreshortens, while each eye takes on a
// near/far size difference so it reads as a real head-turn, not a flat slide.
/** Max parallax shift of the whole face toward the cursor. */
const FOLLOW_MAX = 4
/** Overall foreshorten (the face squashes on the turned axis) at full deflection. */
const FORESHORTEN = 0.08
/** Yaw near/far eye-size difference at full horizontal deflection. */
const EYE_YAW_ASYM = 0.18
/** Pitch near/far difference (eyes vs letter) at full vertical deflection. */
const PITCH_ASYM = 0.1
/** Pivot the face foreshortens about (roughly the face's visual centre). */
const FACE_CX = 50
const FACE_CY = 52
/** Pivot the letter scales about (its placement centre; LETTER_CENTER in geometry). */
const MARK_CX = 50
const MARK_CY = 65
/** Per-frame easing toward the target (spring-ish; higher = snappier). */
const FOLLOW_EASE = 0.16

/** Props for {@link AnimatedLetterface}. */
export interface AnimatedLetterfaceProps extends LetterfaceProps {
  /** Per-instance mode. Highest priority after reduced-motion. */
  readonly mode?: LetterfaceMode
  /** Context placement: `solo` animates on interaction, `list` stays static. */
  readonly context?: LetterfaceContextMode
  /**
   * Cursor-follow tilt source. `hover` (default) tilts toward the pointer only
   * while it is over the avatar; `pointer` follows the cursor anywhere on the
   * page (fun for a single hero avatar, distracting for lists). Ignored under
   * reduced motion.
   */
  readonly track?: 'hover' | 'pointer'
}

/** An in-flight transition triggered by a seed change. */
interface Transition {
  readonly kind: 'morph' | 'swap'
  readonly id: number
  readonly from: LetterfaceDescriptor
}

/** An opt-in animated Letterface avatar with reduced-motion + live-typing transitions. */
export function AnimatedLetterface(props: AnimatedLetterfaceProps): ReactNode {
  const { mode, context, seed, shape, size, label, background, flat, showInitial, mappingVersion, idPrefix, className, style } = props
  const track = props.track ?? 'hover'
  const defaults = useLetterfaceDefaults()
  const colors = props.colors ?? defaults.colors
  const hue = props.hue ?? defaults.hue
  const autoId = useId()
  const { effective } = useLetterfaceMotion({ mode, context })
  const prefix = idPrefix ?? autoId
  const resolvedShape: Shape = shape ?? defaults.shape

  const descriptor = deriveLetterface(seed, mappingVersion)

  // --- transition state (must be declared before any early return) ---
  const prevRef = useRef<LetterfaceDescriptor>(descriptor)
  const counterRef = useRef(0)
  const [tx, setTx] = useState<Transition | null>(null)

  // --- cursor-follow perspective refs (only wired up in the animated tree) ---
  const svgRef = useRef<SVGSVGElement>(null)
  const followRef = useRef<SVGGElement>(null)
  const markRef = useRef<SVGGElement>(null)
  const leftEyeRef = useRef<SVGGElement>(null)
  const rightEyeRef = useRef<SVGGElement>(null)

  // Simulate a head-turn toward the cursor entirely INSIDE the frame, so the
  // avatar never paints outside its declared box (no ancestor overflow can crop
  // it). The whole face parallax-shifts and foreshortens; each eye takes on a
  // near/far size difference (turn right → the right eye compresses and the left
  // grows) and the letter foreshortens the same way; vertical cursor does the
  // pitch equivalent. Native pointer listeners + a rAF spring write transforms
  // imperatively (no per-frame React renders). `track='hover'` follows only over
  // the avatar; `track='pointer'` follows the cursor across the page. The
  // animated tree is never mounted under reduced motion, so this is
  // reduced-motion-safe without an extra guard.
  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return
    const s = { tnx: 0, tny: 0, nx: 0, ny: 0, raf: 0 }
    const write = (): void => {
      const { nx, ny } = s
      const idle = nx === 0 && ny === 0 && s.tnx === 0 && s.tny === 0
      // Whole face: parallax shift toward the cursor + foreshorten on the turned axis.
      const tx = (nx * FOLLOW_MAX).toFixed(2)
      const ty = (ny * FOLLOW_MAX).toFixed(2)
      const sx = (1 - FORESHORTEN * Math.abs(nx)).toFixed(4)
      const sy = (1 - FORESHORTEN * Math.abs(ny)).toFixed(4)
      followRef.current?.setAttribute(
        'transform',
        idle ? '' : `translate(${tx} ${ty}) translate(${FACE_CX} ${FACE_CY}) scale(${sx} ${sy}) translate(${-FACE_CX} ${-FACE_CY})`,
      )
      // Letter: pitch near/far — looking down brings it forward (larger), up recedes.
      const markScale = (1 + PITCH_ASYM * ny).toFixed(4)
      markRef.current?.setAttribute(
        'transform',
        idle ? '' : `translate(${MARK_CX} ${MARK_CY}) scale(${markScale}) translate(${-MARK_CX} ${-MARK_CY})`,
      )
      // Eyes: yaw near/far (cursor-side eye smaller) × pitch (eyes recede looking down).
      const pitch = 1 - PITCH_ASYM * ny
      const ls = ((1 + EYE_YAW_ASYM * nx) * pitch).toFixed(4)
      const rs = ((1 - EYE_YAW_ASYM * nx) * pitch).toFixed(4)
      leftEyeRef.current?.setAttribute('transform', idle ? '' : `scale(${ls})`)
      rightEyeRef.current?.setAttribute('transform', idle ? '' : `scale(${rs})`)
    }
    const tick = (): void => {
      s.nx += (s.tnx - s.nx) * FOLLOW_EASE
      s.ny += (s.tny - s.ny) * FOLLOW_EASE
      write()
      if (Math.abs(s.tnx - s.nx) + Math.abs(s.tny - s.ny) > 0.002) {
        s.raf = requestAnimationFrame(tick)
      } else {
        s.nx = s.tnx
        s.ny = s.tny
        write()
        s.raf = 0
      }
    }
    const ensure = (): void => {
      if (!s.raf) s.raf = requestAnimationFrame(tick)
    }
    const aim = (clientX: number, clientY: number): void => {
      const r = svg.getBoundingClientRect()
      if (!r.width || !r.height) return
      const dx = clientX - (r.left + r.width / 2)
      const dy = clientY - (r.top + r.height / 2)
      // hover: normalize over the avatar; pointer: over a fraction of the viewport.
      const refX = track === 'pointer' ? Math.max(180, window.innerWidth * 0.32) : r.width / 2
      const refY = track === 'pointer' ? Math.max(180, window.innerHeight * 0.32) : r.height / 2
      s.tnx = Math.max(-1, Math.min(1, dx / refX))
      s.tny = Math.max(-1, Math.min(1, dy / refY))
      ensure()
    }
    const recenter = (): void => {
      s.tnx = 0
      s.tny = 0
      ensure()
    }
    const onMove = (ev: PointerEvent): void => aim(ev.clientX, ev.clientY)
    const cleanups: Array<() => void> = []
    if (track === 'pointer') {
      window.addEventListener('pointermove', onMove, { passive: true })
      document.addEventListener('mouseleave', recenter)
      window.addEventListener('blur', recenter)
      cleanups.push(() => window.removeEventListener('pointermove', onMove))
      cleanups.push(() => document.removeEventListener('mouseleave', recenter))
      cleanups.push(() => window.removeEventListener('blur', recenter))
    } else {
      svg.addEventListener('pointermove', onMove)
      svg.addEventListener('pointerleave', recenter)
      svg.addEventListener('pointercancel', recenter)
      cleanups.push(() => svg.removeEventListener('pointermove', onMove))
      cleanups.push(() => svg.removeEventListener('pointerleave', recenter))
      cleanups.push(() => svg.removeEventListener('pointercancel', recenter))
    }
    return () => {
      for (const c of cleanups) c()
      if (s.raf) cancelAnimationFrame(s.raf)
    }
  }, [effective, prefix, track])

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
      <Letterface
        seed={seed}
        shape={shape}
        size={size}
        label={label}
        background={background}
        flat={flat}
        colors={colors}
        hue={hue}
        showInitial={showInitial}
        mappingVersion={mappingVersion}
        idPrefix={prefix}
        className={className}
        style={style}
      />
    )
  }

  const composeOpts = { shape: resolvedShape, colors, hue, showInitial }
  const scene = composeLetterface(descriptor, composeOpts)
  const pieces = buildLetterfaceSvgPieces(scene, {
    size,
    label,
    idPrefix: prefix,
    flat,
    ...(background !== undefined ? { background } : {}),
  })
  const { eyes, mark, outline } = scene

  const interactive = effective === 'interactive'
  const rootClass = [LETTERFACE_CLASS.root, interactive ? LETTERFACE_CLASS.interactive : LETTERFACE_CLASS.ambient, className]
    .filter(Boolean)
    .join(' ')

  const rootAttrs: Record<string, string | number> = { ...pieces.attributes }
  if (interactive) delete rootAttrs['aria-hidden']

  const outlineProps =
    outline && !flat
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
  const fromScene = morphing ? composeLetterface(tx.from, composeOpts) : null

  const eyeGroups = (swap: boolean): ReactNode =>
    eyes.centers.map((c, i) => (
      <g key={i} transform={`translate(${c.x} ${c.y})`}>
        {/* Per-eye perspective scale (imperative, about the eye centre) — kept
            outside the blink group so it never fights the blink CSS transform. */}
        <g ref={i === 0 ? leftEyeRef : rightEyeRef}>
          <g
            className={swap ? LETTERFACE_CLASS.eyeSwap : LETTERFACE_CLASS.eye}
            dangerouslySetInnerHTML={{ __html: renderEyeShape(eyes.variant, eyes.scale) }}
          />
        </g>
      </g>
    ))

  return (
    <svg ref={svgRef} {...rootAttrs} className={rootClass} style={style} {...(interactive ? { tabIndex: 0 } : {})}>
      <style dangerouslySetInnerHTML={{ __html: LETTERFACE_MOTION_CSS }} />
      {label ? <title>{label}</title> : null}
      <defs dangerouslySetInnerHTML={{ __html: pieces.defs + (morphing ? buildGooFilter(gooId) : '') }} />
      {background ? <rect width={CANONICAL_SIZE} height={CANONICAL_SIZE} fill={background} /> : null}
      <g clipPath={`url(#${pieces.clipId})`}>
        <g dangerouslySetInnerHTML={{ __html: pieces.backdropRect + pieces.washRect }} />
        <g className={LETTERFACE_CLASS.flare} dangerouslySetInnerHTML={{ __html: pieces.flareRects }} />
        <g dangerouslySetInnerHTML={{ __html: pieces.shadeRect }} />
      </g>

      {/* Foreground (letter + eyes). followRef carries the whole-face parallax +
          foreshorten; markRef and the per-eye refs add the near/far perspective. */}
      <g ref={followRef}>
        {morphing && fromScene && scene.showInitial ? (
          <>
            <g ref={markRef} fill={pieces.markFill} filter={`url(#${gooId})`}>
              <g transform={fromScene.mark.transform}>
                <g className={LETTERFACE_CLASS.morphOut}>
                  <path d={fromScene.mark.path} fillRule={fromScene.mark.fillRule} />
                </g>
              </g>
              <g transform={mark.transform}>
                <g className={LETTERFACE_CLASS.morphIn}>
                  <path d={mark.path} fillRule={mark.fillRule} />
                </g>
              </g>
            </g>
            <g fill={pieces.markFill} {...outlineProps}>
              {eyeGroups(false)}
            </g>
          </>
        ) : (
          <g fill={pieces.markFill} {...outlineProps}>
            {scene.showInitial ? (
              <g ref={markRef}>
                <path d={mark.path} transform={mark.transform} fillRule={mark.fillRule} />
              </g>
            ) : null}
            {eyeGroups(Boolean(swapping))}
          </g>
        )}
      </g>
    </svg>
  )
}
