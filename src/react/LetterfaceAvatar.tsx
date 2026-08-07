'use client'

/**
 * `<LetterfaceAvatar>` — the common "show the user's photo, else a generated avatar"
 * pattern in one component. Renders the `src` image when it loads and
 * automatically falls back to the deterministic `<Letterface>` for `name` when `src`
 * is missing or fails to load. All the normal Letterface props (shape, size, colors,
 * flat, …) are forwarded to the fallback.
 */

import { useState, type ReactNode } from 'react'
import { Letterface, type LetterfaceProps } from './Letterface'
import type { Shape } from '../core/types'

/** Props for {@link LetterfaceAvatar}. */
export interface LetterfaceAvatarProps extends Omit<LetterfaceProps, 'seed'> {
  /** Image URL (e.g. an uploaded photo). Falls back to the generated avatar if absent/broken. */
  readonly src?: string | null
  /** Seed for the generated fallback (name / email / id); also the default alt text. */
  readonly name: string | null | undefined
  /** Alt text for the image (defaults to `label`, then `name`). */
  readonly alt?: string
}

/** Approximate border-radius per frame shape for the `<img>` (squircle is inexact). */
const SHAPE_RADIUS: Record<Shape, string> = {
  circle: '50%',
  rounded: '22%',
  squircle: '28%',
  square: '0',
}

/** An avatar that shows `src`, falling back to a generated Letterface for `name`. */
export function LetterfaceAvatar({ src, name, alt, ...letterfaceProps }: LetterfaceAvatarProps): ReactNode {
  const [failed, setFailed] = useState(false)
  const size = letterfaceProps.size ?? 128
  const label = alt ?? letterfaceProps.label ?? name ?? undefined

  if (src && !failed) {
    const shape = letterfaceProps.shape ?? 'squircle'
    return (
      <img
        src={src}
        alt={label ?? ''}
        width={size}
        height={size}
        onError={() => setFailed(true)}
        className={letterfaceProps.className}
        style={{
          width: size,
          height: size,
          objectFit: 'cover',
          borderRadius: SHAPE_RADIUS[shape],
          display: 'block',
          ...letterfaceProps.style,
        }}
      />
    )
  }

  return <Letterface seed={name} {...letterfaceProps} label={label} />
}
