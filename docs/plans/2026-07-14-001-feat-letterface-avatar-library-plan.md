---
title: "feat: Letterface deterministic letter-creature avatar library"
type: feat
status: completed
date: 2026-07-14
origin: docs/brainstorms/2026-07-14-letterface-avatar-generator-requirements.md
---

# feat: Letterface deterministic letter-creature avatar library

## Summary

Build Letterface as a single zero-dependency TypeScript package with three subpath entries — a framework-agnostic render **core** (`.`), a **React** wrapper (`./react`), and a **CLI** (`./cli`). The core turns a normalized seed into a deterministic static SVG (hash → PRNG → eye + gradient lanes over an OKLCH-derived palette baked to sRGB hex); the React wrapper adds the opt-in animated layer (goo-crossfade morph, blink, living gradient) with CSS-first reduced-motion; the CLI rasterizes the *same* SVG to PNG deterministically with resvg.

---

## Problem Frame

Products need an intentional, on-brand avatar for people with no photo — the driving case is Channex's guest table, where the fallback appears many times and must stay cheap, yet the same identity may also appear in featured/interactive placements. Full context and the product rationale live in the origin doc (see Sources & References). This plan is the technical realization of that spec; it does not re-litigate the product shape.

---

## Requirements

This plan satisfies the origin requirements R1–R21 (see origin). Grouped by the subsystem that carries them:

- **Identity & determinism:** R1 (same seed → same avatar, offline), R2 (seed derives letter + eye + gradient), R3 (first initial; probabilistic distinctness), R17 (per-seed, canonical-seed guidance), R18 (empty-seed placeholder), R19 (versioned/frozen mapping).
- **Visual identity:** R4 (white letter + eyes on multi-stop flare gradient), R5 (seeded eye shape), R6 (circular safe zone), R7 (white mark + low-contrast outline), R20 (normalized eye-anchor).
- **Shape:** R8 (integrator-chosen circle/square/squircle/rounded, default squircle; identity shape-independent).
- **Rendering modes:** R9 (static by default, no runtime JS), R10 (opt-in animated: blink, goo-morph, living gradient), R11 (single toggle, per-instance + app-wide default), R12 (reduced-motion → static), R13 (context `solo`/`list` mode + hover/focus/tap triggers).
- **Distribution:** R14 (framework-agnostic core, React wrapper first), R15 (CLI SVG+PNG), R16 (SVG primary + PNG export), R21 (label / aria-label).

**Origin actors:** A1 Integrator (developer), A2 End user (viewer).
**Origin flows:** F1 Fallback avatar (static), F2 Live avatar as you type (animated), F3 Generate a static asset file (CLI).
**Origin acceptance examples:** AE1 (R1/R2/R3), AE2 (R6/R8), AE3 (R7), AE4 (R3/R10), AE5 (R12), AE6 (R11), AE7 (R18), AE8 (R19).

---

## Scope Boundaries

### Deferred for later

*(carried from origin — product/version sequencing)*
- Additional framework wrappers (Vue / web-component / plain-JS) beyond the v1 React wrapper — the core is framework-agnostic, so these are additive.
- Additional letterform sets, eye-shape families, or palette packs beyond the initial hand-authored set.
- Making the context mode (`solo` / `list`) a default or headline behavior.
- Non-Latin scripts and multi-letter monograms beyond a single initial.

### Outside this product's identity

*(carried from origin — positioning)*
- An interactive avatar builder / customization studio.
- Photo upload, cropping, or hosting.
- A backend / API service.

### Deferred to Follow-Up Work

*(plan-local implementation sequencing)*
- `flubber`/path-interpolation morph as a high-fidelity alternative to goo-crossfade: separate follow-up, only if a future mode wants precise vector tweening.
- A headless-browser (Playwright) CLI renderer for exact runtime parity: follow-up; resvg is the v1 default.
- Splitting into a monorepo of separate packages (`@letterface/core`, `@letterface/react`, …): only if the single-package-with-subpaths outgrows itself.
- Final production A–Z + eye art and the production palette values: author-supplied; this plan ships a small placeholder set to develop against.

---

## Context & Research

### Relevant Code and Patterns

Greenfield repo — no existing code to extend. Existing artifacts that constrain the build:
- `assets/letterforms/README.md`, `assets/eyes/README.md`, `assets/references/README.md` — the author-facing asset contract (shared square viewBox, flat `currentColor`/`#fff` fills, eyes as a separate layer placed against a per-letterface eye-anchor, white-mark-with-outline).
- DiceBear (`@dicebear/*`) is the closest architecture analog (framework-agnostic core + converter + CLI, versioned immutable style tables, byte-identical output). It is an **architecture reference only** — no code or assets are copied from it, nor from facehash / outpacelabs-avatars / oreo-design-avatar (origin constraint).

### Institutional Learnings

- `docs/solutions/` does not exist — no prior institutional learnings to apply.

### External References

- Seeding: hash-then-PRNG (FNV-1a → mulberry32), draw lanes sequentially; never digit-slice a weak hash. bryc PRNG collection; DiceBear derivation.
- Color: OKLCH for perceptual lightness; serialize to sRGB hex in emitted SVG (rasterizers don't parse `oklch()`); `culori` used only in build/CLI/react, never the core. APCA magnitude as the legibility design signal (Lc ≥ ~60 for the letterface), WCAG 2 as the documented fallback.
- Goo: `feGaussianBlur`+`feColorMatrix`; `color-interpolation-filters="sRGB"`; wide filter region; animate child transforms not the blur; < ~6 animated primitives; Safari-iOS alpha multiplier ≤ 20.
- Rasterization: `@resvg/resvg-js` (2.6.x) renders native SVG filters faithfully and is cross-platform deterministic; vector letterface paths (not `<text>`) make raster font-independent.
- Packaging: subpath `exports` with types-first ordering, dual `.d.ts`/`.d.cts`, `sideEffects:false`, React optional peer, motion lazy-loaded; gate with `publint` + `@arethetypeswrong/cli`. `tsup` multi-entry (esbuild) with `isolatedDeclarations`.
- Accessibility: CSS-first `@media (prefers-reduced-motion)` so SSR first paint is correct; JS hook (`useSyncExternalStore`, server snapshot = reduced) only to halt JS loops. Avatar `role="img"` + label, or `aria-hidden` decorative default.

---

## Key Technical Decisions

- **Single package, three subpath entries** (`.`, `./react`, `./cli`) over a monorepo: smaller ceremony for a lib this size; the exports map keeps the core dependency-free and lets the CLI/React reuse it without pulling React/motion into the core. Splitting later stays non-breaking if the exports map is right.
- **Identity via hash → PRNG → sequential lanes** (normalize → FNV-1a → mulberry32; draw eye index, then gradient params): decorrelates near-identical seeds ("John Smith" vs "John Doe") far better than slicing bits of one weak hash. Zero-dependency, no native module.
- **Versioned, append-only mapping** with a frozen `MAPPING_VERSION`: existing avatars never change when eye/palette/letter sets grow (R19/AE8). Enforced by a golden-corpus snapshot test, not just discipline.
- **OKLCH authoring → sRGB-hex output**: perceptual lightness control for the flare and the legibility floor, but hex in the SVG so rasterizers and no-JS contexts render identically. Oklab↔sRGB math inlined in the core (zero-dep); `culori` only in build/CLI/react. Emitted hex is quantized to 8-bit through a fixed, **engine-independent rule** (not raw `Math.cbrt`/`pow` output), so the SVG string is byte-identical across JS engines and CPU arches; a dev-time differential test asserts the inlined OKLCH→hex equals `culori` for a sample of inputs before U10 freezes it.
- **White mark + conditional outline, filter-free**: keep the mark pure white (R4); when APCA magnitude under the mark drops below the floor, add a plain stroke / soft-shadow outline (not a blur filter) so the static + PNG paths stay deterministic. Evaluated **once per seed** against the palette's lightest stop, so it's stable under the living gradient.
- **Canonical static frame**: one shared frozen pose (open eyes at the neutral anchor, gradient phase 0) is the single source rendered by static mode, the reduced-motion fallback, and the CLI — so all three derive from the **same byte-identical SVG source** for a seed (AE1/AE5/F3), and the CLI PNG is byte-reproducible per pinned resvg version. (Browser-rendered SVG and resvg-rendered PNG share the same *identity*, not identical pixels — different rasterizers; the guarantee is SVG-source equality + per-version PNG reproducibility, not cross-renderer pixel equality.)
- **Goo-crossfade for the letter morph**: render outgoing + incoming letterface in one goo-filtered group and cross-fade transform/opacity; cheaper and more on-brand than path interpolation, no extra dependency. Under reduced-motion the animated component renders the **filter-free canonical frame** (bypasses the goo entirely), matching the static component and CLI byte-for-byte — a resting blur filter is not pixel-equal to the filter-free frame, so it is bypassed, not merely paused.
- **Eye-variant change = blink-masked swap**: discrete eye SVGs can't tween cleanly, so on an eye-variant change the eyes blink closed and reopen as the new shape; the letter goo-morphs only when the first initial changes.
- **Mode precedence (spec gap, now fixed)**: `reduced-motion` > per-instance mode > `solo`/`list` context > app-wide default. `solo`/`list` are overridable defaults, not hard locks.
- **Animation CSS/WAAPI-first**: blink + gradient drift are pure CSS/WAAPI (no JS runtime, GPU-friendly, reduced-motion via media query); Framer Motion (`motion`, lazy via `LazyMotion`) is reserved for the richer interactive path and never lands in the core or static bundle.
- **resvg for CLI PNG**: deterministic cross-platform raster that reproduces native filters; Playwright renderer deferred as an escape hatch.

---

## Open Questions

### Resolved During Planning

- Non-name seed "first initial" rule (origin deferred): resolve to the first Unicode letter after normalization; if none exists, render the empty-seed placeholder (R18). Finalize the normalization form (NFC + trim + case-fold) in U2.
- Eye-shape variant count / seed mapping (origin deferred): start with ~6–8 placeholder eye shapes indexed by a dedicated PRNG lane; final count lands with the author's real eye set. Sized so same-initial collision probability stays low at realistic list sizes (R3).
- Legibility rule (origin deferred): white mark + conditional plain outline evaluated once per seed against the lightest stop, APCA floor ~Lc 60 (see Key Decisions).
- PNG export mechanism (origin deferred): `@resvg/resvg-js`.
- Channex stack (origin deferred): does not block v1 — the core is framework-agnostic and React ships first; confirm later only to decide whether a second wrapper is prioritized.

### Deferred to Implementation

- Exact APCA threshold and outline weight/opacity/blur — tune against the real palette range and the pale-peach reference case (U3).
- Exact goo `stdDeviation` / `feColorMatrix` alpha threshold and the safe-zone padding needed to contain goo spread in circle frames — tune during U9/U10.
- Idle-resume debounce duration and living-gradient timeline behavior during typing — settle during U9.
- Final asset-build step shape (how author SVGs in `assets/` become typed path/anchor data) — decide in U4 against the first real letterface drop.
- Which single CI platform/arch mints the committed golden PNG hashes (recorded in `corpus.json`); contributors on other arches run only the SVG-string assertions.
- The exact engine-independent hex-quantization rule, and whether the golden corpus runs on a second JS engine in CI to prove SVG-string platform-independence.

---

## Output Structure

    letterface/
      package.json            # exports map (. / ./react / ./cli), peers, bin
      tsconfig.json           # isolatedDeclarations
      tsup.config.ts          # multi-entry ESM+CJS+dts
      src/
        index.ts              # core public API (.)
        react.ts              # ./react entry
        cli.ts                # ./cli entry
        core/
          seed.ts             # normalize + FNV-1a + mulberry32 + lanes
          version.ts          # MAPPING_VERSION + versioned lookup tables
          oklch.ts            # inlined Oklab <-> sRGB math + gamut clamp
          palette.ts          # flare gradient generation + legibility floor
          geometry.ts         # safe-zone, shape masks, eye-anchor placement
          compose.ts          # assemble letter + eyes + gradient + outline
          render.ts           # deterministic static SVG string + canonical frame
          types.ts
        assets/
          letterforms.ts      # placeholder A-Z letterface paths + eye-anchors
          eyes.ts             # placeholder eye shapes
        react/
          Letterface.tsx           # static, server-safe
          LetterfaceProvider.tsx   # app-wide default (mode/shape)
          AnimatedLetterface.tsx   # "use client" animated layer
          goo.ts              # goo filter + crossfade helpers
          useLetterfaceMotion.ts   # reduced-motion + mode resolution
        cli/
          index.ts            # arg parsing, batch, output naming
          raster.ts           # resvg SVG -> PNG
      scripts/
        build-assets.ts       # author assets/*.svg -> typed path/anchor data
      test/
        __fixtures__/corpus.json   # golden seed corpus

*(Scope declaration, not a constraint — the implementer may adjust the layout.)*

---

## High-Level Technical Design

> *This illustrates the intended approach and is directional guidance for review, not implementation specification. The implementing agent should treat it as context, not code to reproduce.*

**Derivation pipeline (core, deterministic):**

    seed ──normalize──▶ hash(FNV-1a) ──seed──▶ PRNG(mulberry32)
                                                   │
             ┌──── firstInitial(normalized) ───────┤ (letter is the initial, not PRNG-drawn)
             │                                      ├── lane 1 ─▶ eyeIndex   (mod EYES[version].length)
             │                                      └── lane 2 ─▶ gradient params (hue, spread, chroma, stops, angle)
             ▼                                                        │
          letter path ◀── assets[version] ──▶ eye path        palette(OKLCH ▶ sRGB hex) + legibility outline
             └──────────────┬───────────────────┬──────────────────────┘
                            ▼
                  compose(canonical frame) ─▶ static SVG string  ──▶ (React static | CLI ▶ resvg PNG)
                            └─ animated layer wraps the same composition (React only, opt-in)

**Mode resolution (React, evaluated per instance):**

    reduced-motion?  ──yes─▶ STATIC (canonical frame)
        │no
    per-instance mode set? ──yes─▶ that mode
        │no
    context solo/list?  ──solo─▶ ANIMATED   ──list─▶ STATIC
        │neither
    app-wide default (LetterfaceProvider) ─▶ its mode (default: static)

**F2 live-typing state machine (animated only):**

```mermaid
stateDiagram-v2
    [*] --> Placeholder: empty / no-initial seed
    Placeholder --> Settled: first initial appears (goo-morph in)
    Settled --> Typing: seed changes
    Typing --> Typing: keystroke — gradient cross-fades; eye-variant change = blink-masked swap; initial change = goo-morph
    Typing --> Settled: input idle (debounce)
    Settled --> Placeholder: backspace to empty (goo-morph out)
    Settled --> Idle: ambient blink + living gradient (independent timeline)
    Idle --> Typing: seed changes
    Settled --> Static: reduced-motion flip / mode switch (settle to canonical frame)
```

---

## Implementation Units

### Phase A — Core static engine

- U1. **Package scaffold & build tooling**

**Goal:** Establish the zero-dependency package skeleton, subpath exports, and packaging gates so every later unit builds and publishes cleanly.

**Requirements:** R14 (structural)

**Dependencies:** None

**Files:**
- Create: `package.json`, `tsconfig.json`, `tsup.config.ts`, `README.md`, `.gitignore`
- Create: `src/index.ts`, `src/react.ts`, `src/cli.ts` (stubs)
- Test: `test/packaging.test.ts`

**Approach:**
- `exports` map for `.` / `./react` / `./cli`, types-first, dual ESM/CJS; `sideEffects:false`; React + react-dom as optional peers; `@resvg/resvg-js` an optional dependency (CLI-only); `motion` and `culori` confined to `./react` and `./cli` / build.
- `tsup` multi-entry (esm+cjs+dts), `isolatedDeclarations` in tsconfig, `bin` → CLI.
- Wire `publint` and `@arethetypeswrong/cli` as scripts.

**Patterns to follow:** DiceBear's core/converter/CLI separation (architecture only). Research's exports-map + types-first ordering.

**Test scenarios:**
- Happy path: `tsup` build emits `dist/{index,react,cli}.{js,cjs,d.ts}`.
- Integration: `publint` and `attw` pass against the packed tarball (types resolve for `.`, `./react`, `./cli` in both ESM and CJS).
- Edge case: importing `.` does not pull `react` or `motion` into the module graph (assert core stays dependency-free).

**Verification:** `npm pack` + `publint` + `attw` all green; core entry has zero runtime dependencies.

---

- U2. **Deterministic identity engine**

**Goal:** Turn a raw seed into stable, versioned indices for the letter, eye, and gradient — the heart of determinism.

**Requirements:** R1, R2, R3, R17, R18, R19

**Dependencies:** U1

**Files:**
- Create: `src/core/seed.ts`, `src/core/version.ts`, `src/core/types.ts`
- Test: `test/seed.test.ts`, `test/version.test.ts`

**Approach:**
- Normalize (trim, Unicode NFC, case-fold) → FNV-1a → seed mulberry32 → draw eye lane, then gradient-param lanes in a fixed order. Letter = first Unicode letter of the normalized seed; if there is none, or the first letter has no letterface in the current set (e.g. a non-Latin initial — out of v1 scope per origin), fall back to the deterministic placeholder marker.
- `version.ts` holds `MAPPING_VERSION` and append-only, immutable lookup tables; index functions reduce by the table length *for that version*.
- Public derivation returns a resolved descriptor (letter, eyeIndex, gradient params, isPlaceholder, version).

**Execution note:** Implement the derivation test-first — the golden-corpus contract (U10) depends on it being pinned early.

**Test scenarios:**
- Covers AE1. Happy path: `"John Smith"` and `"John Doe"` → same letter `J`, different eyeIndex and gradient params; identical descriptor on re-run.
- Covers AE7. Edge case: `""`, `"   "`, `null`, `undefined` → `isPlaceholder = true` with a fixed descriptor.
- Edge case: `"john"`, `" John "`, `"JOHN"` normalize to the same descriptor (R17).
- Edge case: `"123"` (no letter) → placeholder; `"123a"` → letter `A`.
- Covers AE8. Integration: appending an entry to the vNext eye table leaves every v1 descriptor unchanged.
- Distribution: over a large random seed set, eye/gradient lanes show low correlation (no digit-slice artifacts).

**Verification:** Same seed → identical descriptor across runs and platforms; empty/placeholder and normalization rules hold; v1 tables frozen.

---

- U3. **Palette engine (OKLCH flare → sRGB hex + legibility)**

**Goal:** Generate soft multi-stop flare gradients from gradient params and guarantee the white mark stays legible.

**Requirements:** R4 (gradient), R7

**Dependencies:** U2

**Files:**
- Create: `src/core/oklch.ts`, `src/core/palette.ts`
- Test: `test/palette.test.ts`

**Approach:**
- Inline Oklab↔linear-sRGB matrices + a chroma-clamp for gamut mapping; emit `#rrggbb` stops (no `oklch()` in output).
- Build a multi-stop flare from the seed's gradient params; bias a slightly deeper stop under the mark's safe zone.
- Compute APCA magnitude of white against the lightest stop; if below the floor, flag an outline treatment (weight/opacity) — evaluated once per seed.

**Test scenarios:**
- Happy path: given fixed gradient params → deterministic ordered sRGB-hex stops; no `oklch()` substring in output.
- Covers AE3. Edge case: a very pale palette → outline flag set; white mark contrast (with outline) clears the APCA floor.
- Edge case: a saturated/dark palette → no outline flag (mark already legible).
- Edge case: out-of-sRGB OKLCH values are gamut-clamped (all emitted hex in-gamut).

**Verification:** Every generated palette yields a legible white mark (outline applied only when needed); output is pure sRGB hex and deterministic per seed.

---

- U4. **Geometry, compositing & placeholder assets**

**Goal:** Place the letter + eyes inside the safe zone across all shapes, and ship a placeholder asset set to develop against.

**Requirements:** R4 (composition), R5, R6, R8, R20

**Dependencies:** U2

**Files:**
- Create: `src/core/geometry.ts`, `src/core/compose.ts`, `src/assets/letterforms.ts`, `src/assets/eyes.ts`
- Create: `scripts/build-assets.ts`
- Test: `test/geometry.test.ts`

**Approach:**
- Shared square viewBox; shape masks for circle / square / squircle (superellipse) / rounded-rect; identity (letter/eyes/gradient) is invariant across shapes — only the mask + visible gradient change.
- Each placeholder letterform carries a normalized eye-anchor (position + scale); eye variants are placed/scaled against it.
- Safe zone = inscribed circle with padding; reserve extra headroom sized to the goo filter's max blur (used later by U9/U10) so morphs never clip in circle frames.
- `build-assets.ts` converts author SVGs in `assets/letterforms|eyes/` into typed path/anchor data; a placeholder set ships until real art lands.

**Test scenarios:**
- Covers AE2. Happy path: one seed rendered circle vs square → letter + eyes byte-identical; only the mask/visible-gradient differs; nothing clipped in the circle.
- Edge case: a wide letterface (`W`) and a narrow letterface (`I`) both keep eyes on-anchor and inside the safe zone.
- Edge case: safe-zone headroom ≥ configured goo max-blur radius.

**Verification:** All four shapes render the same identity uncllipped; eye-anchor placement holds across letterface widths.

---

- U5. **Static SVG renderer (F1 fallback + identity source)**

**Goal:** Assemble descriptor + palette + geometry into the deterministic static SVG that is the fallback and the single identity source for every path.

**Requirements:** R1, R4, R7, R9, R18, R21

**Dependencies:** U3, U4

**Files:**
- Create: `src/core/render.ts`; update `src/index.ts` (public core API)
- Test: `test/render.test.ts`

**Approach:**
- Render the **canonical static frame** (open eyes at neutral anchor, gradient phase 0) — the exact frame reused by reduced-motion and the CLI.
- Empty/placeholder seed → the fixed neutral placeholder mark.
- Integer viewBox, snapped coordinates, sRGB-hex only, no `<text>`, no filters. Accept an `idPrefix` for SSR-stable gradient/mask ids. Accept an optional accessible `label` (root `role="img"`; decorative `aria-hidden` when absent).

**Test scenarios:**
- Covers AE1. Happy path: same seed → byte-identical SVG string across runs; different seeds → different SVG.
- Covers AE7. Edge case: empty seed → the fixed placeholder SVG.
- Edge case: `label` present → `role="img"` + accessible name; absent → `aria-hidden`.
- Edge case: distinct `idPrefix` values → no id collisions when two SVGs share a document.
- Integration: output contains no `<text>`, no filter primitives, and no `oklch(` substring.

**Verification:** Deterministic, filter-free, font-independent SVG; placeholder and aria behaviors hold; ready to feed React-static and the CLI.

---

### Phase B — Distribution surfaces (static)

- U6. **React static wrapper + provider**

**Goal:** A server-safe static `<Letterface>` plus an app-wide default provider — the R11 static half and the SSR-correct baseline.

**Requirements:** R8, R9, R11, R14, R21

**Dependencies:** U5

**Files:**
- Create: `src/react/Letterface.tsx`, `src/react/LetterfaceProvider.tsx`; update `src/react.ts`
- Test: `test/react-letterface.test.tsx`

**Approach:**
- `<Letterface seed shape mode label />` renders the core SVG with no hooks/effects — usable in RSC/SSR and string rendering. `useId()` (or provider-supplied prefix) namespaces ids.
- `<LetterfaceProvider>` sets an app-wide default (mode + shape) that instances inherit and can override (mode precedence groundwork; animated resolution lands in U8).

**Test scenarios:**
- Happy path: `<Letterface seed="john" />` server-renders to the core static SVG (no client directive needed).
- Covers AE6. Integration: provider default + a per-instance override → only the overridden instance differs.
- Edge case: two `<Letterface>` on one page → unique filter/gradient ids (no collision).
- Edge case: SSR render matches client render (no hydration mismatch, no effects).

**Verification:** Static React avatars render identically on server and client; provider default + override compose correctly.

---

- U7. **CLI batch generator (SVG + PNG)**

**Goal:** A CLI that turns one or many seeds into deterministic SVG/PNG files for no-JS contexts (F3).

**Requirements:** R15, R16, R17, R19

**Dependencies:** U5

**Files:**
- Create: `src/cli/index.ts`, `src/cli/raster.ts`; update `src/cli.ts`
- Test: `test/cli.test.ts`

**Approach:**
- Accept a single seed or a batch (file / stdin, one seed per line). Options: `--shape` (default squircle), `--size` (px, default 128, `@2x`), `--format` (svg|png|both), `--background` (default transparent), `--mapping-version` (default latest), `-o <dir>`.
- Batch mode is driven by the origin's bulk use (many guests in one list — single-seed-per-invocation is impractical there). Output filenames derived from a hash of `(seed, version, shape, size)` — never the raw seed (emails/UUIDs/`..`/collisions are unsafe); a **manifest** (seed → filename) is emitted alongside so outputs map back to people. Overwrite (output is deterministic).
- PNG via `@resvg/resvg-js` at exact integer size; strip timestamps/metadata for byte-reproducibility. Renders the same canonical static frame from U5.

**Test scenarios:**
- Covers F3. Happy path: one seed → an SVG file whose content equals the core SVG for that seed.
- Happy path: a batch of N seeds via stdin → N files named by content hash.
- Edge case: seeds `jan@x.com`, `../etc`, and two same-initial names → safe, unique, collision-free filenames.
- Edge case: circle shape + no `--background` → PNG has transparent corners; with `--background` → corners filled.
- Covers AE8. Integration: `--mapping-version v1` reproduces a v1 avatar unchanged after the table has grown.
- Integration: same seed → byte-identical PNG across repeated runs.

**Verification:** SVG output matches the component; PNG is deterministic, correctly sized, alpha/background correct; batch + safe naming work.

---

### Phase C — Animated layer (React, opt-in)

- U8. **Animated component: blink, living gradient, mode resolution**

**Goal:** The opt-in `<AnimatedLetterface>` — ambient animation plus the full mode/precedence/interaction resolution.

**Requirements:** R10 (blink + living gradient), R11, R12, R13

**Dependencies:** U6

**Files:**
- Create: `src/react/AnimatedLetterface.tsx`, `src/react/useLetterfaceMotion.ts`
- Test: `test/animated-letterface.test.tsx`

**Approach:**
- `"use client"`; CSS/WAAPI blink + gradient drift (no per-frame JS); `motion` lazy-loaded via `LazyMotion` only if richer interactive control is used.
- Reduced-motion: CSS `@media` gates genuinely CSS-declared motion for a correct first paint; a `useSyncExternalStore` hook (server snapshot = reduced) **explicitly cancels WAAPI (`element.animate`) timelines** — the media query alone does not stop them — and handles a **runtime** reduced-motion flip → settle to the canonical frame.
- Resolve effective mode by precedence: `reduced-motion` > per-instance mode > `solo`/`list` > provider default. `solo` = animate (on-interaction by default: hover **and** focus/tap, with defined teardown — un-hover/blur settles after the current blink cycle); `list` = static.
- Ambient timeline runs independently; typing cross-fades the palette over it (not reset).

**Test scenarios:**
- Covers AE5. Happy path: reduced-motion set → renders the canonical static frame, no motion.
- Edge case: runtime reduced-motion flip after mount → animating avatar settles to the canonical frame.
- Edge case (precedence): app default animated + instance `list` → static; instance `list` + explicit `animated` override → animated.
- Edge case (triggers): hover, keyboard focus, and tap each start animation; blur/un-hover settles; tap has a defined stop.
- Integration: no reduced-motion → blink + gradient drift run via CSS/WAAPI without React re-renders.

**Verification:** Mode precedence resolves deterministically; reduced-motion is honored at mount and on live flips; triggers reach keyboard/touch users with clean teardown.

---

- U9. **Goo-morph letter transition + eye-variant swap**

**Goal:** The signature transitions — gooey letter morph on initial change and blink-masked eye-variant swap while typing (F2/AE4).

**Requirements:** R6 (safe-zone headroom), R10 (goo-morph), R3

**Dependencies:** U8

**Files:**
- Create: `src/react/goo.ts`; update `src/react/AnimatedLetterface.tsx`
- Test: `test/goo-morph.test.tsx`

**Approach:**
- Goo filter (`feGaussianBlur`+`feColorMatrix`, `sRGB` interpolation, wide region, `useId`-namespaced); goo-crossfade outgoing/incoming letterfaces by animating child transforms, never the blur params; keep animated primitives < ~6.
- Letter morph fires only on first-initial change; eye-variant change = blink-masked swap; placeholder↔mark handled as morph endpoints.
- Interruption policy: a new seed cancels the in-flight transition and restarts from the current visual state. Under reduced-motion the component renders the filter-free canonical frame (goo bypassed) so it matches the static/CLI output exactly.

**Test scenarios:**
- Covers AE4. Happy path: typing `J → Ja → Jan` → eyes + gradient transition each keystroke while the letter stays `J`; morph fires only when the initial changes (e.g. edit to `Kan`).
- Edge case: eye-variant change → blink-masked swap (eyes close, reopen new shape).
- Edge case: paste / keystrokes faster than the morph → in-flight transition cancels and restarts from current state (no queue pile-up).
- Edge case: backspace to empty → morph out to placeholder; typing from empty → morph in.
- Edge case: reduced-motion → renders the filter-free canonical frame (goo bypassed); byte-matches the static component for the same seed.
- Edge case: mid-morph gooey letter stays inside the circle safe zone (headroom from U4 respected).

**Verification:** Letter morph + eye swap read cleanly, never clip in circle frames, survive rapid input, and degrade correctly under reduced motion.

---

### Phase D — Determinism & release gates

- U10. **Golden-corpus determinism suite + release gates**

**Goal:** Lock the determinism and versioning contract and the packaging health so regressions are caught in CI.

**Requirements:** R1, R19 (enforcement); R14 (packaging)

**Dependencies:** U5, U7 (needs static SVG + PNG paths); U2 (version tables)

**Files:**
- Create: `test/__fixtures__/corpus.json`, `test/determinism.test.ts`, `test/version-freeze.test.ts`
- Update: CI script wiring in `package.json`

**Approach:**
- A fixed corpus of representative seeds (names, emails, UUID, empty, non-Latin, same-initial pairs). The **byte-identical SVG string is the cross-platform determinism tripwire** — asserted, and validated on ≥2 JS engines/arches (color hex must not drift). The **exact PNG hash is scoped to one canonical CI platform/arch** (recorded in `corpus.json`) and skipped elsewhere — resvg PNG hashing is single-platform regression detection, not a cross-machine guarantee.
- A build/test differential asserts the core's inlined OKLCH→hex equals `culori` (a dev-dependency) so a color-math error is caught before it freezes.
- A version-freeze test appends to a copy of a vNext table and asserts every v1 snapshot is unchanged.
- **The baseline is provisional until the author's real A–Z / eye / palette art replaces the placeholders**: the `MAPPING_VERSION` freeze and v1 publication are gated on real art landing, so the placeholder→real swap is a pre-freeze re-baseline, not a v1 freeze violation.
- Pin the resvg version; a bump requires a deliberate re-baseline.

**Execution note:** Characterization-style — snapshot current output and treat drift on a frozen version as a release blocker.

**Test scenarios:**
- Covers AE1. Happy path: every corpus seed → SVG string matches the committed snapshot.
- Covers AE8. Integration: growing a vNext table leaves all v1 SVG/PNG snapshots byte-identical.
- Integration: PNG hash stable across repeated runs (metadata stripped).
- Integration: the SVG-string snapshot matches on a second JS engine/arch (color hex byte-stable); the exact PNG-hash assertion runs only on the canonical platform.
- Integration: inlined OKLCH→hex matches `culori` across a sampled OKLCH grid.
- Edge case: a deliberate change to a v1 table fails the freeze test loudly.

**Verification:** Determinism and version-freeze are enforced in CI; `publint`/`attw` remain green; a resvg bump is a conscious, re-baselined change.

---

## System-Wide Impact

- **Interaction graph:** The core static SVG (U5) is the single identity source; React-static (U6), the animated layer (U8/U9), and the CLI (U7) all wrap or rasterize *that same* composition. A change to `compose`/`render` ripples to every surface — the golden corpus (U10) is the tripwire.
- **Error propagation:** The core never throws for user input — empty/invalid seeds resolve to the deterministic placeholder (R18). The CLI surfaces file/IO errors; the render path itself is total.
- **State lifecycle risks:** Animated-layer timers/animations must be cleaned up on unmount and on reduced-motion flips (U8) to avoid leaks; the ambient timeline must not desync the canonical frame used by static exports.
- **API surface parity:** `shape`, `mode`, `label`, and `mapping-version` must mean the same thing across `<Letterface>`, `<AnimatedLetterface>`, and the CLI. Divergence breaks the "same identity everywhere" guarantee.
- **Integration coverage:** SSR/hydration parity (U6), reduced-motion mount + runtime flip (U8), and SVG↔PNG identity (U7/U10) are the cross-layer behaviors unit tests alone won't prove.
- **Unchanged invariants:** The core stays zero-dependency and framework-free; React and motion never enter the `.` module graph; emitted SVG stays filter-free and font-free on the static path.

---

## Risks & Dependencies

| Risk | Mitigation |
|------|------------|
| Goo filter jank or clipping in circle frames / on Safari iOS | Animation is opt-in and instance-limited; animate transforms not blur; sRGB interpolation; wide filter region; safe-zone headroom (U4/U9); alpha multiplier ≤ 20 |
| SVG↔PNG drift (fonts, filters, color functions) | Vector paths not `<text>`; sRGB hex not `oklch()`; filter-free static path; resvg pinned; golden PNG-hash corpus (U10) |
| Byte-determinism breaking on FP color math (`cbrt`/`pow`) across JS engines/arches | Engine-independent 8-bit hex quantization + differential-vs-`culori` test; SVG string is the cross-platform tripwire (validated on ≥2 engines); PNG hash scoped to one canonical platform (U3/U10) |
| Golden corpus frozen against throwaway placeholder art | U10 baseline + `MAPPING_VERSION` freeze are provisional; v1 publication gated on real art landing, so placeholder→real is a pre-freeze re-baseline (U10) |
| Silent avatar change on set expansion | Versioned append-only tables + `MAPPING_VERSION` + version-freeze test (U2/U10) |
| Broken package types / wrong export conditions | `publint` + `attw` CI gates; types-first exports; dual `.d.ts`/`.d.cts` (U1) |
| Core accidentally pulling in React/motion/culori | Optional peers; deps confined to `./react` / `./cli` / build; dependency-graph assertion (U1) |
| SSR reduced-motion flash / hydration mismatch | CSS-first motion gating; `useSyncExternalStore` server snapshot = reduced (U8) |
| Placeholder art diverging from final art contract | `assets/*` READMEs pin the contract; `build-assets.ts` converts author SVGs; placeholder swapped out when real art lands |

---

## Documentation / Operational Notes

- README: install, the `.` / `./react` / `./cli` surfaces, the static-vs-animated toggle and provider, shape options, the mapping-version guarantee, and canonical-seed guidance (R17).
- Publish checklist: `publint` + `attw` green, corpus snapshots current, resvg version noted in release notes on any bump.
- Author handoff: point contributors at `assets/*/README.md` for the letterface/eye/anchor contract.

---

## Sources & References

- **Origin document:** [docs/brainstorms/2026-07-14-letterface-avatar-generator-requirements.md](docs/brainstorms/2026-07-14-letterface-avatar-generator-requirements.md)
- Asset contracts: `assets/letterforms/README.md`, `assets/eyes/README.md`, `assets/references/README.md`
- External: DiceBear (architecture analog), bryc PRNG collection (FNV-1a/mulberry32), Evil Martians OKLCH, APCA readability thresholds, `@resvg/resvg-js`, Motion `LazyMotion`, `publint` / `@arethetypeswrong/cli`, `tsup`. (Full URLs captured in Phase 1 research.)
