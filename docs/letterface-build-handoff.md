# Letterface — Build Handoff (for a fresh session)

**Purpose:** Everything a new Claude Code session needs to build Letterface with `/ce-work`, without re-deriving the prior session's brainstorm, reviews, and research. Read this, then run ce-work on the plan.

## Start here

1. Read the plan (the authoritative build spec): `docs/plans/2026-07-14-001-feat-letterface-avatar-library-plan.md`
2. Read the origin requirements (the "what"): `docs/brainstorms/2026-07-14-letterface-avatar-generator-requirements.md`
3. Run: `/ce-work docs/plans/2026-07-14-001-feat-letterface-avatar-library-plan.md`
4. Build in plan order (Phase A → D, U1 → U10). Build against the placeholder asset set; real art swaps in later.

## What Letterface is

An open-source (MIT) **deterministic avatar library**. A seed (name / email / id) → a white **first-initial letter + two eyes** (a little character) on a soft multi-stop **"flare" gradient**, in the integrator's chosen frame shape. It renders **static by default** (the no-photo fallback, cheap in bulk) with an **opt-in animated** layer (blinking eyes, gooey letter-morph, living gradient). Driving consumer: **Channex** (guest-table fallback).

## Current state

- **Greenfield repo:** only `LICENSE`, `docs/` (this handoff + brainstorm + plan), and `assets/*/README.md`. No code, no `package.json` yet.
- Pipeline completed this session: brainstorm → requirements doc (6-persona reviewed & hardened) → plan doc (4-persona reviewed & hardened). Both docs are final and user-confirmed.

## Locked product decisions (do NOT re-litigate)

- Deterministic **fallback**, not an interactive builder.
- **Static-by-default + animation opt-in** (not always-live).
- **Keep the animated layer in v1** (it's the signature; static-default de-risks perf).
- **Framework-agnostic core + React wrapper first.** Core is zero-dependency; React/motion never enter the core graph.
- **Shape is integrator-chosen** (circle / square / squircle / rounded, default squircle); identity is shape-independent.
- **Mark stays WHITE.** Legibility on pale palettes = a low-contrast **outline / shadow** — NOT tinting the mark darker, NOT forbidding pale palettes.
- **Context mode = explicit `solo` / `list` prop + hover/focus/tap** triggers (no magic density auto-detection). Mode precedence: `reduced-motion` > per-instance mode > `solo`/`list` > app default.

## Hard constraint

**Original code + original colors.** Do NOT copy code or palettes from `facehash.dev`, `github.com/outpacelabs/avatars`, or `github.com/BIAsia/oreo-design-avatar` — conceptual references only. DiceBear is an *architecture* analog (also not to be copied). Open-source MIT.

## Research cheat-sheet (so you don't have to re-research)

**Current versions (2026-07):** `motion` 12.42.2 (import from `motion/react`), `react` 19.2.7, `@resvg/resvg-js` 2.6.2, `culori` 4.0.2, `tsup` 8.5.1 (or `tsdown` 0.22.7), `typescript` 7.0.2 (use `isolatedDeclarations`).

- **Seeding:** normalize (trim / NFC / case-fold) → **FNV-1a** → **mulberry32** PRNG → draw eye lane, then gradient params, sequentially. NEVER digit-slice a weak hash (the boring-avatars anti-pattern). DiceBear (FNV-1a + mulberry32) is the precedent.
- **Versioning:** append-only *immutable* lookup tables per `MAPPING_VERSION`; a golden-corpus snapshot test enforces the freeze. Freeze is **provisional until real art lands**.
- **Palette:** author in **OKLCH** (inline the Oklab↔sRGB matrices in the core, zero-dep), gamut-clamp, emit **sRGB hex** (never `oklch()` — rasterizers don't parse it). Quantize hex to 8-bit via a fixed **engine-independent rule** for cross-engine byte-stability. **APCA** magnitude as the legibility signal (letterface target |Lc| ≥ 60), WCAG 2 as documented fallback. `culori` lives only in build/CLI/react (dev-dep) and is **differential-tested** against the core's math.
- **Goo morph:** `feGaussianBlur` (stdDeviation ~9–10) + `feColorMatrix` (alpha row `0 0 0 18 -7`); `color-interpolation-filters="sRGB"`; wide filter region (~-50%/200%); animate **child transforms, not the blur**; keep < ~6 animated primitives; Safari-iOS alpha multiplier ≤ 20. Use a **goo-crossfade** between letterfaces. Under reduced-motion, render the **filter-free canonical frame** (bypass the goo, don't "freeze" it).
- **Rasterization:** `@resvg/resvg-js` for the CLI PNG (deterministic cross-platform, faithful native filters). **Vector letterface paths, never `<text>`.** PNG-hash gate = single canonical platform; the **SVG string is the cross-platform determinism tripwire**.
- **Reduced-motion:** CSS `@media` for a correct first paint; the `useSyncExternalStore` hook (server snapshot = reduced) must **explicitly cancel WAAPI `element.animate()` timelines** — the media query alone does not stop WAAPI.
- **Packaging:** single package; subpath `exports` `.` / `./react` / `./cli`; **types-first** ordering; dual `.d.ts`/`.d.cts`; `sideEffects:false`; React an **optional peer**; motion lazy via `LazyMotion`. Gate with **`publint` + `@arethetypeswrong/cli`**. `tsup` multi-entry (esm+cjs+dts).
- **React:** server-safe static `<Letterface>` (no directive) + `"use client"` `<AnimatedLetterface>`. `useId()` for filter/gradient ids (SSR-stable, avoids collisions). Verify the `"use client"` directive survives into `dist`.

## Hardening the plan already bakes in (honor it, don't re-open)

- **Canonical static frame** (open eyes, gradient phase 0) shared by static / reduced-motion / CLI → same **SVG source**, NOT "pixel-identical across rasterizers."
- Determinism scoped by layer: SVG string = cross-platform guarantee; PNG hash = single canonical platform; color hex quantized engine-independently; differential-vs-`culori` test.
- Corpus / `MAPPING_VERSION` freeze is **provisional** until the author's real art replaces placeholders.
- Empty / whitespace / null seed → deterministic placeholder; a non-Latin initial (out of v1 scope) → placeholder.
- **Eye-anchor system:** letterforms carry a normalized eye-anchor; discrete eye SVGs are placed/scaled against it.
- CLI is a **batch pipeline** (bulk guest lists): hash-based filenames + a **seed→filename manifest**.

## Assets

- The build ships a **small placeholder A–Z letterface + eye set** (plan U4), so implementation does not block on final art.
- The author's real art drops into `assets/letterforms/`, `assets/eyes/`, `assets/references/` — see each folder's `README.md` for the contract (shared square viewBox, `currentColor`/`#fff` flat fills, eye-anchor markers, letter-body-only). Swap it in **before the v1 freeze**; the golden corpus re-baselines then.

## Build order (from the plan)

- **Phase A — core static engine:** U1 scaffold → U2 identity engine → U3 palette → U4 geometry + compositing + placeholder assets → U5 static SVG renderer.
- **Phase B — distribution:** U6 React static wrapper → U7 CLI batch generator.
- **Phase C — animated layer:** U8 animated component → U9 goo-morph.
- **Phase D — determinism gates:** U10 golden-corpus + release gates.

## How to start

```
/ce-work docs/plans/2026-07-14-001-feat-letterface-avatar-library-plan.md
```

Then follow the plan's units in order. Ask the user for the real A–Z / eye / palette art whenever it's convenient — the build proceeds on placeholders until then.
