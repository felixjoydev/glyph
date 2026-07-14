# Glyph

**Deterministic letter-creature avatars.** A seed — a name, email, or id — becomes
a white first-initial and a pair of eyes (a little character) on a soft, glowing
**flare** gradient, framed in the shape you choose. The same seed always produces
the same avatar, offline, with no stored state.

Glyph renders **static by default** (cheap enough for a dense list, works in
no-JS contexts) and lets you **opt into animation** — blinking eyes, a gooey
letter-morph, and a living gradient — by flipping one flag.

> Status: pre-1.0. The identity mapping is **provisional** until the final
> hand-authored art lands; see [Versioning](#versioning-mapping_version).

## Install

```sh
npm install glyph
```

`react` / `react-dom` are optional peers (only needed for the `./react` wrapper).
`@resvg/resvg-js` is an optional dependency used only by the CLI for PNG output.

## Three surfaces

Glyph is one package with three subpath entries:

| Import | What it is |
| --- | --- |
| `glyph` | The framework-agnostic **core**. Turns a seed into a deterministic static SVG string. Zero runtime dependencies. |
| `glyph/react` | A **React** wrapper: a server-safe `<Glyph>`, a `<GlyphProvider>` default, and an opt-in `"use client"` `<AnimatedGlyph>`. |
| `glyph/cli` | A **batch CLI** (`glyph`): one or many seeds → deterministic SVG/PNG files. |

```ts
import { renderGlyphSvg } from 'glyph'

const svg = renderGlyphSvg({ seed: 'John Smith', shape: 'squircle', size: 128 })
```

```tsx
import { Glyph } from 'glyph/react'

<Glyph seed="john@example.com" shape="circle" label="John Smith" />
```

```sh
npx glyph "John Smith" --shape squircle --format both -o ./avatars
cat guests.txt | npx glyph --format png -o ./avatars   # batch, one seed per line
```

## Static vs. animated

- **Static** is the default and the fallback. No runtime JavaScript once rendered.
- **Animated** is opt-in per instance, or app-wide via `<GlyphProvider>` with
  per-instance overrides. It automatically falls back to static when the viewer
  has `prefers-reduced-motion` set.

Mode precedence (highest wins): `reduced-motion` → per-instance `mode` →
`solo`/`list` context → `<GlyphProvider>` default.

## Playground

An interactive playground runs against the library source (instant HMR, no build):

```sh
npm install
npm run playground   # opens a Vite dev server
```

Type a name to watch the letter goo-morph when its initial changes, the eyes
blink-swap, and the flare drift; toggle shape, mode (static / animated / solo),
and size; and browse a gallery of sample seeds.

## Shapes

`circle` · `square` · `squircle` (default) · `rounded`. The derived identity
(letter, eyes, gradient) is **shape-independent** — only the frame and the amount
of visible gradient change, so a person looks the same everywhere.

## Versioning (`MAPPING_VERSION`)

The seed → (letter, eye, gradient) mapping is **versioned and frozen**. Growing
the letterform, eye, or palette sets ships behind a new mapping version, so
upgrading Glyph never silently changes an existing avatar. Pin `mappingVersion`
to reproduce an avatar exactly.

## Canonical seed guidance

Determinism is **per-seed, not per-person**: pass one stable canonical identifier
per person (a name *or* an email *or* an id — not mixed across placements), and
they stay consistent everywhere.

## Accessibility

Pass a `label` (→ `role="img"` + accessible name). With no label, Glyph renders
decoratively (`aria-hidden`) on the assumption the person's name is in adjacent
text. Motion is disabled under `prefers-reduced-motion`.

## Contributing art

Hand-authored A–Z letterforms, eye shapes, and palette references live under
`assets/`. See each folder's `README.md` for the contract (`assets/letterforms`,
`assets/eyes`, `assets/references`). `scripts/build-assets.ts` compiles author
SVGs into the typed path/anchor data the core ships.

## License

MIT © Glyph contributors
