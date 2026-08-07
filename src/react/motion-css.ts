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
export const LETTERFACE_CLASS = {
  root: 'letterface-root',
  ambient: 'letterface--ambient',
  interactive: 'letterface--interactive',
  eye: 'letterface-eye',
  flare: 'letterface-flare',
  morphIn: 'letterface-morph-in',
  morphOut: 'letterface-morph-out',
  eyeSwap: 'letterface-eye-swap',
} as const

/** The self-contained stylesheet injected into each animated `<svg>`. */
export const LETTERFACE_MOTION_CSS: string = `
.letterface-root{overflow:visible}
.letterface-eye{transform-box:fill-box;transform-origin:center}
.letterface-flare{transform-box:fill-box;transform-origin:center;will-change:transform}
@keyframes letterface-blink{0%,5%,14%,100%{transform:scaleY(1)}9.5%{transform:scaleY(.08)}}
@keyframes letterface-drift{0%,100%{transform:scale(1) translate(0px,0px)}50%{transform:scale(1.05) translate(1.2px,-1px)}}
.letterface--ambient .letterface-eye{animation:letterface-blink 2.3s ease-in-out infinite}
.letterface--ambient .letterface-flare{animation:letterface-drift 8.5s ease-in-out infinite}
.letterface--interactive:hover .letterface-eye,.letterface--interactive:focus .letterface-eye,.letterface--interactive:focus-within .letterface-eye,.letterface--interactive:active .letterface-eye{animation:letterface-blink 2.3s ease-in-out infinite}
.letterface--interactive:hover .letterface-flare,.letterface--interactive:focus .letterface-flare,.letterface--interactive:focus-within .letterface-flare,.letterface--interactive:active .letterface-flare{animation:letterface-drift 6.5s ease-in-out infinite}
.letterface-morph-in,.letterface-morph-out,.letterface-eye-swap{transform-box:fill-box;transform-origin:center}
@keyframes letterface-morph-in{0%{transform:scale(0)}100%{transform:scale(1)}}
@keyframes letterface-morph-out{0%{transform:scale(1)}100%{transform:scale(0)}}
@keyframes letterface-eye-swap{0%{transform:scaleY(1)}42%{transform:scaleY(.06)}58%{transform:scaleY(.06)}100%{transform:scaleY(1)}}
.letterface-morph-in{animation:letterface-morph-in var(--letterface-morph,440ms) ease-out both}
.letterface-morph-out{animation:letterface-morph-out var(--letterface-morph,440ms) ease-in both}
.letterface-eye-swap{animation:letterface-eye-swap var(--letterface-swap,380ms) ease-in-out both}
@media (prefers-reduced-motion:reduce){.letterface-eye,.letterface-flare,.letterface-morph-in,.letterface-morph-out,.letterface-eye-swap{animation:none !important}}
`.trim()
