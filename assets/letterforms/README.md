# Letterforms (A–Z)

Drop one SVG per letter here.

## Naming
- One case? Name them `a.svg` … `z.svg`.
- Both cases? Put them in `uppercase/` and `lowercase/` subfolders — macOS filesystems are **case-insensitive**, so `A.svg` and `a.svg` would collide.

## Conventions (so the engine can render + recolor them)
- **Consistent square viewBox** across all letterfaces (e.g. `0 0 100 100`) so they align.
- **Single flat fill**, ideally `fill="currentColor"` (or `#fff`) — no baked gradients or strokes. The mark is **always white**; on very pale palettes the engine adds a subtle outline/shadow for legibility (it does **not** tint the letter darker), so keep fills flat and let the renderer own the color.
- Keep each letterface inside the **circular safe zone** (roughly the inscribed circle, with padding) so nothing clips when a product renders circles.
- **Letter body only — no eyes baked in.** The reference image shows the eyes as a separate layer above the letter; eyes live in `../eyes/` so they can vary and animate independently. If your letters *do* include eyes, tell me and we'll adjust the plan.
- **Mark the eye position (R20).** Each letterface needs a **normalized eye-anchor** — where the two eyes sit and how big they are — so any eye shape composites onto any letter. Easiest: leave clear headroom above the letter and, if you can, drop two small marker dots (or a named `<g id="eye-anchor">`) at the intended eye centers; otherwise we'll define a default anchor per letterface.
