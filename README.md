# Letterface

**Deterministic letter-creature avatars.** A seed — a name, email, or id — becomes
a white first-initial and a pair of eyes (a little character) on a soft, glowing
**flare** gradient, framed in the shape you choose. The same seed always produces
the same avatar, offline, with no stored state.

Letterface renders **static by default** (cheap enough for a dense list, works in
no-JS contexts) and lets you **opt into animation** — blinking eyes, a gooey
letter-morph, and a living gradient — by flipping one flag.

> Status: pre-1.0. The identity mapping is **provisional** until the final
> hand-authored art lands; see [Versioning](#versioning-mapping_version).

## Install

```sh
npm install letterface
```

`react` / `react-dom` are optional peers (only needed for the `./react` wrapper).
`@resvg/resvg-js` is an optional dependency used only by the CLI for PNG output.

## Three surfaces

Letterface is one package with three subpath entries:

| Import | What it is |
| --- | --- |
| `letterface` | The framework-agnostic **core**. Turns a seed into a deterministic static SVG string. Zero runtime dependencies. |
| `letterface/react` | A **React** wrapper: a server-safe `<Letterface>`, a `<LetterfaceProvider>` default, and an opt-in `"use client"` `<AnimatedLetterface>`. |
| `letterface/cli` | A **batch CLI** (`letterface`): one or many seeds → deterministic SVG/PNG files. |

```ts
import { renderLetterfaceSvg } from 'letterface'

const svg = renderLetterfaceSvg({ seed: 'John Smith', shape: 'squircle', size: 128 })
```

```tsx
import { Letterface } from 'letterface/react'

<Letterface seed="john@example.com" shape="circle" label="John Smith" />
```

```sh
npx letterface "John Smith" --shape squircle --format both -o ./avatars
cat guests.txt | npx letterface --format png -o ./avatars   # batch, one seed per line
```

## Static vs. animated

- **Static** is the default and the fallback. No runtime JavaScript once rendered.
- **Animated** is opt-in per instance, or app-wide via `<LetterfaceProvider>` with
  per-instance overrides. It automatically falls back to static when the viewer
  has `prefers-reduced-motion` set.

Mode precedence (highest wins): `reduced-motion` → per-instance `mode` →
`solo`/`list` context → `<LetterfaceProvider>` default.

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

## Customization

Everything below is **optional and additive** — omit it and you get the default
seed-derived look, unchanged.

**Fill** — gradient (default) or a flat pastel:

```tsx
<Letterface seed="ada@corp.com" flat />
```

**Face-only** — hide the initial, keep the gradient + eyes:

```tsx
<Letterface seed="ada@corp.com" showInitial={false} />
```

**Custom colors (brand theming)** — pass your brand palette (or lock a single
hue). Each seed still derives a *distinct, deterministic* avatar, but from your
colors instead of the full spectrum; the dark mark's contrast is re-solved so it
stays legible.

```tsx
import { Letterface } from 'letterface/react'
import { PRESET_PALETTES } from 'letterface'

<Letterface seed="ada" colors={['#0d9488', '#14b8a6', '#5eead4']} />  // brand palette
<Letterface seed="ada" hue={210} />                                   // single-hue lock
<Letterface seed="ada" colors={PRESET_PALETTES.ocean} />              // a built-in preset
```

Built-in presets: `sunset` · `ocean` · `forest` · `berry` · `candy`.

**App-wide theming** — set it once on the provider and every avatar inherits it
(individual instances can still override):

```tsx
<LetterfaceProvider colors={brandPalette}>
  <App />
</LetterfaceProvider>
```

**Image with generated fallback** — the "show the photo, else a generated avatar"
pattern in one component:

```tsx
import { LetterfaceAvatar } from 'letterface/react'

<LetterfaceAvatar src={user.photoUrl} name={user.name} size={40} />
```

`src` renders when it loads; on a missing or broken image it falls back to the
deterministic avatar for `name`. All the usual props (`shape`, `colors`, `flat`, …)
are forwarded to the fallback.

**`<img>` / CSS / no React** — get a data URI or a server endpoint:

```ts
import { letterfaceDataUri, renderLetterfaceSvg } from 'letterface'

<img src={letterfaceDataUri({ seed: user.email, size: 64 })} />
```

```ts
// Next.js route handler: app/avatar/[seed]/route.ts
import { renderLetterfaceSvg } from 'letterface'

export function GET(_req: Request, { params }: { params: { seed: string } }) {
  const svg = renderLetterfaceSvg({ seed: params.seed, size: 128 })
  return new Response(svg, {
    headers: { 'content-type': 'image/svg+xml', 'cache-control': 'public, max-age=31536000, immutable' },
  })
}
```

The CLI mirrors these: `--flat`, `--colors #2a9d8f,#e9c46a`, `--hue 210`, `--no-initial`.

## Versioning (`MAPPING_VERSION`)

The seed → (letter, eye, gradient) mapping is **versioned and frozen**. Growing
the letterform, eye, or palette sets ships behind a new mapping version, so
upgrading Letterface never silently changes an existing avatar. Pin `mappingVersion`
to reproduce an avatar exactly.

## Canonical seed guidance

Determinism is **per-seed, not per-person**: pass one stable canonical identifier
per person (a name *or* an email *or* an id — not mixed across placements), and
they stay consistent everywhere.

## Accessibility

Pass a `label` (→ `role="img"` + accessible name). With no label, Letterface renders
decoratively (`aria-hidden`) on the assumption the person's name is in adjacent
text. Motion is disabled under `prefers-reduced-motion`.

## Contributing art

Hand-authored A–Z letterforms, eye shapes, and palette references live under
`assets/`. See each folder's `README.md` for the contract (`assets/letterforms`,
`assets/eyes`, `assets/references`). `scripts/build-assets.ts` compiles author
SVGs into the typed path/anchor data the core ships.

## License

MIT © Letterface contributors
