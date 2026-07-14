# Eye shapes

The "face" layer — a set of eye-shape variants, selected deterministically by the seed and animated (blink / idle) in the animated render.

## Conventions
- One SVG per eye-shape variant (e.g. `round.svg`, `oval.svg`, `sleepy.svg`, `wide.svg`, …).
- **Same square viewBox** as the letterforms; the pair is positioned and scaled onto each letter's **eye-anchor** (R20), so draw the two eyes centered in a neutral pose and let the renderer place them.
- `fill="currentColor"` / `#fff`, flat — same recolor reasons as the letters.
- Provide the neutral / open eye pose; blink and look states can be derived in code, or supply extra poses if you'd rather they be hand-drawn.

_You mentioned the A–Z SVGs + color references first — no rush on these. The folder's here for when you get to the eye set._
