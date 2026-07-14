/**
 * Animation CSS for the animated layer (U8/U9).
 *
 * Pure CSS keyframes + class hooks — no per-frame JavaScript, GPU-friendly
 * (transforms only), and reduced-motion aware via `@media`. The animated tree
 * only renders when motion is allowed (the hook renders the static frame under
 * reduced-motion), so the `@media` block is a belt-and-suspenders safety.
 *
 * Ambient mode animates continuously; interactive (solo) mode animates only on
 * hover / focus / tap, reaching keyboard and touch users (R13).
 */

/** Global class names used by the animated SVG tree. */
export const GLYPH_CLASS = {
  root: 'glyph-root',
  ambient: 'glyph--ambient',
  interactive: 'glyph--interactive',
  eye: 'glyph-eye',
  flare: 'glyph-flare',
} as const

/** The self-contained stylesheet injected into each animated `<svg>`. */
export const GLYPH_MOTION_CSS: string = `
.glyph-root{overflow:visible}
.glyph-eye{transform-box:fill-box;transform-origin:center}
.glyph-flare{transform-box:fill-box;transform-origin:center;will-change:transform}
@keyframes glyph-blink{0%,90%,100%{transform:scaleY(1)}94%{transform:scaleY(.08)}97%{transform:scaleY(1)}}
@keyframes glyph-drift{0%,100%{transform:scale(1) translate(0px,0px)}50%{transform:scale(1.05) translate(1.2px,-1px)}}
.glyph--ambient .glyph-eye{animation:glyph-blink 5.4s ease-in-out infinite}
.glyph--ambient .glyph-flare{animation:glyph-drift 8.5s ease-in-out infinite}
.glyph--interactive:hover .glyph-eye,.glyph--interactive:focus .glyph-eye,.glyph--interactive:focus-within .glyph-eye,.glyph--interactive:active .glyph-eye{animation:glyph-blink 3.4s ease-in-out infinite}
.glyph--interactive:hover .glyph-flare,.glyph--interactive:focus .glyph-flare,.glyph--interactive:focus-within .glyph-flare,.glyph--interactive:active .glyph-flare{animation:glyph-drift 6.5s ease-in-out infinite}
@media (prefers-reduced-motion:reduce){.glyph-eye,.glyph-flare{animation:none !important}}
`.trim()
