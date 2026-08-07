---
date: 2026-07-14
topic: letterface-avatar-generator
---

# Letterface — Deterministic Letter-Creature Avatar Library

## Summary

Letterface is an open-source, deterministic avatar library: a name / email / id maps to a white first-initial and a pair of eyes — a little character — on a soft "flare" gradient, framed in the integrator's chosen shape. It renders **static by default** (cheap, works anywhere) with an **opt-in animated** version (blinking eyes, gooey letter-morph, living gradient), integrated by installing a package and flipping one flag.

---

## Problem Frame

Products constantly need an avatar for a person who has no photo — guests in a Channex property list, users in any app. The usual stand-ins are either bland (flat initials on a solid fill) or generic (identicons), carrying no brand personality; and the livelier third-party options are built for one-at-a-time display, so dropping them into a dense list taxes the page.

Channex feels this acutely: its no-photo fallback appears many times in a guest table, where it must look intentional and stay cheap — yet the same identity may also show up in larger, interactive placements where blandness is a missed opportunity. The result today is a forced trade: accept visual blandness at scale, or pay in performance and bundle weight for something that looks alive.

---

## Actors

- A1. **Integrator (developer)**: installs Letterface into their product, chooses the frame shape and static/animated mode, and passes a seed per person. The primary audience — the "user" who consumes the library.
- A2. **End user (viewer)**: sees the avatar as a stand-in for a person with no photo. Does not interact with Letterface directly; may have `prefers-reduced-motion` set at the OS level.

---

## Key Flows

- F1. **Fallback avatar in a product (static)**
  - **Trigger:** a person has no profile photo and the product needs to show their avatar.
  - **Actors:** A1, A2
  - **Steps:** integrator passes the person's seed (name / email / id) → Letterface deterministically derives the letter, eye shape, and gradient → renders a static avatar in the integrator's chosen shape, many times over in a list.
  - **Outcome:** a consistent, recognizable, on-brand avatar; identical for the same seed everywhere; cheap enough to render in bulk.
  - **Covered by:** R1, R2, R3, R4, R6, R7, R8, R9

- F2. **Live avatar as you type (animated)**
  - **Trigger:** an interactive or featured context (onboarding, profile header, playground) where the name is being entered or highlighted.
  - **Actors:** A1, A2
  - **Steps:** integrator enables animation → as the seed changes each keystroke, eyes and gradient re-derive and transition; the letter goo-morphs when the initial changes; eyes blink / idle-animate → if the viewer prefers reduced motion, it renders static instead.
  - **Outcome:** a lively, distinctive avatar that reflects the input in real time, degrading gracefully to static when motion is reduced or in dense/auto contexts.
  - **Covered by:** R2, R3, R10, R11, R12, R13

- F3. **Generate a static asset file**
  - **Trigger:** integrator needs an image file for a context where JavaScript can't run (notification email, export, Open Graph image).
  - **Actors:** A1
  - **Steps:** integrator runs the generator command with a seed and options → receives an SVG and/or PNG file.
  - **Outcome:** a portable avatar image usable in no-JS contexts, identical in identity to the live component for the same seed.
  - **Covered by:** R9, R15, R16

---

## Requirements

**Identity & determinism**
- R1. Given any input string (name, email, or id), Letterface produces the same avatar every time, with no network calls and no stored state — fully client-side and offline.
- R2. The seed deterministically derives three elements: the displayed **letter**, the **eye shape/style**, and the **gradient palette**.
- R3. The displayed letter is the **first initial** of the input. Two inputs that share a first initial are *usually* distinguished by different eye shapes and gradients — distinctness is **probabilistic, not guaranteed**, and the eye×palette space is sized so same-initial collisions stay rare at realistic list sizes.
- R17. Determinism is **per-seed, not per-person**: the same seed always yields the same avatar, but a person only stays consistent if every placement is fed one stable canonical seed. Integrators pass a single canonical identifier per person (name *or* email *or* id — not mixed across placements).
- R18. Empty, whitespace-only, null, or undefined seeds render a **deterministic neutral placeholder** (fixed letterface, gradient, and eye shape) rather than erroring or rendering blank — a nameless record still gets a stable avatar.
- R19. The seed→(letter, eye, gradient) mapping is **versioned and frozen**: expanding the letterform, eye, or palette sets ships behind an explicit mapping version, so upgrading Letterface never silently changes an existing avatar. R1's guarantee is scoped to a mapping version.

**Visual identity**
- R4. The mark is a single **white letter plus a pair of white eyes**, composed into one little character, over a soft multi-stop "flare" gradient. Letterforms are the project's own hand-authored A–Z letterfaces.
- R5. Eye shape/style varies across a defined set and is selected deterministically by the seed.
- R6. The letter + eyes are laid out inside a **circular safe zone** so they are never clipped when the frame is a circle; square / squircle / rounded frames simply reveal more of the gradient around that safe zone.
- R7. The mark stays **white on every gradient**; legibility on pale palettes is guaranteed with a **subtle outline / shadow** applied only when contrast is low — not by tinting the mark darker, and not by forbidding pale palettes — so the always-white identity (R4) and the pale-palette range (AE3) both hold.
- R20. Each hand-authored letterform carries a **normalized eye-anchor** (position + reference scale); eye-shape variants are positioned and scaled against that anchor at render time, rather than baking eyes into every letter×eye combination — keeping eyes decoupled from the 26 letterfaces and from the frame shape.

**Shape**
- R8. The frame shape is chosen by the **integrator** — circle, square, squircle, or rounded-rect — and defaults to **squircle**. The derived identity (letter, eyes, gradient) is unchanged across shapes; only the frame and the amount of visible gradient differ.

**Static / animated rendering**
- R9. Letterface renders **static by default**. The static output is the fallback avatar and needs no JavaScript at runtime once produced.
- R10. An **opt-in animated** render adds: blinking / idle eye animation, a **gooey morph** of the letter when the initial changes, and a **living (animated) gradient**. The animation is deliberately crafted for a polished, distinctive, "fun" feel.
- R11. Switching between static and animated is a **single, obvious toggle** for integrators — settable per instance and as an app-wide default that individual instances can override.
- R12. When the viewer has `prefers-reduced-motion` set, the animated render **automatically falls back to static**.
- R13. An optional **context mode**: the integrator marks a placement as `solo` or `list` (no automatic density detection) — `solo` animates, `list` stays static. Where animation is gated on interaction, it triggers on hover **and** focus / tap, so touch and keyboard users reach it too. Available but **off by default**.

**Distribution**
- R14. Letterface's **render core is framework-agnostic**; v1 ships a **React wrapper** as the first installable, drop-in component (minimal setup, facehash-style install-and-a-prop). Further framework wrappers reuse the same core.
- R15. A **command-line generator** produces static SVG and PNG files from a seed, for no-JS contexts.
- R16. Output supports both **SVG** (primary) and **PNG** (raster export).

**Accessibility**
- R21. Letterface accepts a **`label` / `aria-label`**; when none is supplied it renders decoratively (`aria-hidden`), on the assumption the person's name appears in adjacent text. (Motion accessibility is covered by R12.)

---

## Acceptance Examples

- AE1. **Covers R1, R2, R3.** Given the inputs "John Smith" and "John Doe" rendered separately, both show the letter "J" but with different eye shapes and different gradients; re-rendering either later produces a pixel-identical avatar.
- AE2. **Covers R6, R8.** Given one person's avatar rendered as a circle and as a square, the letter and eyes sit fully inside both (never clipped) and are identical; only the amount of gradient visible around them differs.
- AE3. **Covers R7.** Given a seed whose palette is very pale, when rendered, the white letter + eyes remain clearly legible — the low-contrast outline / shadow treatment keeps them from washing out while the mark stays white.
- AE4. **Covers R3, R10.** Given the animated render while a user types "J" → "Ja" → "Jan", the eyes and gradient transition on every keystroke while the letter stays "J"; the letter goo-morphs only if the first initial itself changes (e.g., editing to "Kan").
- AE5. **Covers R12.** Given a viewer with `prefers-reduced-motion` enabled, when an animated avatar mounts, it renders as a static avatar with no motion.
- AE6. **Covers R11.** Given an integrator who set the app-wide default to animated, when they render one avatar with a static override, only that avatar is static while the rest remain animated.
- AE7. **Covers R18.** Given an empty or whitespace-only seed, when rendered, Letterface produces a fixed neutral placeholder avatar (the same letterface, gradient, and eyes every time) rather than an error or a blank frame.
- AE8. **Covers R19.** Given an existing avatar for seed "john", when the eye or palette sets are later expanded under a new mapping version, re-rendering "john" at its pinned version yields an identical avatar; the new families appear only when the integrator opts into the new version.

---

## Success Criteria

- **Human outcome:** in a real product (Channex), a no-photo person shows a recognizable, on-brand avatar that looks intentional in a dense guest list and delightful in a featured/interactive placement — and the same person always looks the same.
- **Integrator adoption:** a developer can install Letterface and show avatars in a few minutes, and can switch any placement between static and animated by changing one thing; dense lists stay smooth because the default path is static.
- **Downstream handoff:** planning can proceed without inventing product behavior — the identity model (seed → letter / eyes / gradient), the two render modes, the shape system, the distribution surfaces, and the accessibility defaults are all specified.

---

## Scope Boundaries

### Deferred for later

- **Additional framework wrappers** (web component / plain-JS / Vue) beyond the v1 React wrapper — the render core is already framework-agnostic, so these are additive, not a rebuild.
- Additional **letterform sets, eye-shape families, or palette packs** beyond the initial hand-authored set.
- Making the **context mode** (`solo` / `list`) a default or headline behavior (it ships available-but-off in v1).
- **Non-Latin scripts** and **multi-letter monograms** beyond a single initial.

### Outside this product's identity

- An **interactive avatar builder** or end-user customization studio — Letterface is a deterministic fallback, not a design tool.
- **Photo upload, cropping, or hosting** — Letterface never stores or serves user images.
- A **backend / API service** — Letterface is client-side and offline by design; no network dependency.

---

## Key Decisions

- **Deterministic fallback as the core model** (not an interactive builder): a fallback should be auto-generated and stable per input, which matches the Channex use and all three reference projects.
- **Static-by-default + animation-as-opt-in-enhancement** (not always-live): avatars appear in bulk and in no-JS contexts, where always-live animation causes jank, bundle bloat, and breaks emails/exports. Static is the fallback; animation is the delight layer applied where it's cheap.
- **Identity is shape-independent:** the integrator picks the frame; the seed-derived letter / eyes / gradient stay constant, so a person looks the same everywhere.
- **Original implementation and original colors:** no code and no palettes copied from facehash, outpacelabs/avatars, or oreo-design-avatar. Letterface is written from scratch and open-source (MIT). The three are conceptual references only.
- **Framework-agnostic render core, React-first wrapper for v1**: the deterministic core carries no framework dependency (the R15 CLI requires this anyway), and React ships first as a thin wrapper with facehash-style install-and-flip-one-flag ergonomics. Any non-React consumer wraps the same core, so the Channex-stack assumption no longer bets the whole v1.

---

## Dependencies / Assumptions

- The project supplies its own hand-authored **A–Z letterform SVGs** and **eye-shape set** (to be provided by the author).
- The **render core is framework-agnostic**; the v1 React wrapper ships first. A non-React Channex is served by wrapping the same core, so its stack no longer gates v1.
- The **animated render** uses a real motion library (author preference: Framer Motion) and is polished via the interface-craft / make-interfaces-feel-better skills. The exact library is a planning-level choice.
- The **gooey morph** relies on SVG filter compositing (blur + color-matrix); its cost in bulk is a core reason animation is opt-in.

---

## Outstanding Questions

### Deferred to Planning

- [Affects R3][Technical] For non-name seeds (email, UUID), how is the "first initial" chosen — first alphabetic character, first character, or a normalized rule?
- [Affects R5][Technical] How many eye-shape variants, and how is the seed mapped to them for good visual distribution across inputs?
- [Affects R7][Technical] Tune the low-contrast **outline / shadow** treatment (weight, opacity, blur) and the contrast threshold that triggers it, validated across the palette range — including the pale-peach case from the reference image.
- [Affects R14] Confirm Channex's frontend stack to decide which wrapper ships first (React is the default) — the framework-agnostic core means this no longer blocks v1.
- [Affects R16][Technical] The PNG export mechanism for the no-JS / file path.
