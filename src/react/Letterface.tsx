'use client'

/**
 * `<Letterface>` (U6) — the static avatar component.
 *
 * Part of the `./react` client boundary (the sibling `<LetterfaceProvider>` is a React
 * context). It renders an **inert** SVG: no `useState`/`useEffect`, no runtime
 * behavior after paint — just markup. It builds that SVG from the core
 * `renderLetterface()`, the same source the CLI rasterizes, so the identity is
 * byte-for-byte the same everywhere (only the outer `<svg>` attributes are
 * React's). `useId()` namespaces gradient/clip ids (SSR-stable, per-instance
 * unique); `useContext` inherits the provider's default shape.
 *
 * For zero client JS — dense server-rendered lists, emails, RSC — use the core
 * `renderLetterfaceSvg()` string directly instead of this component.
 */

import { useId, type CSSProperties, type ReactNode } from 'react'
import { renderLetterface } from '../core/render'
import type { MappingVersion, Shape } from '../core/types'
import { useLetterfaceDefaults } from './LetterfaceProvider'

/** Props for {@link Letterface}. */
export interface LetterfaceProps {
  /** The seed (name / email / id). Empty/invalid → the neutral placeholder. */
  readonly seed: string | null | undefined
  /** Frame shape. Overrides the provider default; falls back to squircle. */
  readonly shape?: Shape
  /** Rendered pixel size (width = height). Default 128. */
  readonly size?: number
  /** Accessible name (→ role="img" + aria-label + <title>). Omit for decorative. */
  readonly label?: string
  /** Optional solid background painted behind the frame shape. */
  readonly background?: string
  /** Fill the frame with a flat pastel instead of the flare gradient. */
  readonly flat?: boolean
  /** Brand palette (hex); each seed derives its base hue from one. Inherits the provider. */
  readonly colors?: readonly string[]
  /** Lock to a single brand hue (0..360). Overrides `colors`; inherits the provider. */
  readonly hue?: number
  /** Draw the letter. `false` = face-only (gradient + eyes). Default true. */
  readonly showInitial?: boolean
  /** Mapping version to pin (default latest). */
  readonly mappingVersion?: MappingVersion
  /** Explicit id namespace (defaults to a stable per-instance useId). */
  readonly idPrefix?: string
  readonly className?: string
  readonly style?: CSSProperties
}

/** A deterministic, static Letterface avatar. Inert after paint (no runtime JS). */
export function Letterface({
  seed,
  shape,
  size,
  label,
  background,
  flat,
  colors,
  hue,
  showInitial,
  mappingVersion,
  idPrefix,
  className,
  style,
}: LetterfaceProps): ReactNode {
  const defaults = useLetterfaceDefaults()
  const autoId = useId()
  const { attributes, markup } = renderLetterface({
    seed,
    shape: shape ?? defaults.shape,
    size,
    label,
    background,
    flat,
    colors: colors ?? defaults.colors,
    hue: hue ?? defaults.hue,
    showInitial,
    mappingVersion,
    idPrefix: idPrefix ?? autoId,
  })

  return (
    <svg {...attributes} className={className} style={style} dangerouslySetInnerHTML={{ __html: markup }} />
  )
}
