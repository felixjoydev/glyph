import { useMemo, useState } from 'react'
import { AnimatedGlyph, Glyph } from 'glyph/react'
import { renderGlyphSvg, type Shape } from 'glyph'

const SHAPES: Shape[] = ['squircle', 'circle', 'square', 'rounded']
const MODES = [
  { key: 'animated', label: 'Animated' },
  { key: 'static', label: 'Static' },
  { key: 'solo', label: 'Solo (hover)' },
] as const
type Mode = (typeof MODES)[number]['key']

const SAMPLES = [
  'John Smith',
  'Ada Lovelace',
  'Priya Kumar',
  'Zoë',
  'grace@hey.com',
  'Wendell',
  'Xander',
  'María José',
  'Quinn',
  'Kofi Mensah',
  '你好',
  '',
]

function Chips<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T
  options: ReadonlyArray<{ key: T; label: string }>
  onChange: (v: T) => void
}) {
  return (
    <div className="chips">
      {options.map((o) => (
        <button
          key={o.key}
          className="chip"
          aria-pressed={value === o.key}
          onClick={() => onChange(o.key)}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function App() {
  const [seed, setSeed] = useState('Ada Lovelace')
  const [shape, setShape] = useState<Shape>('squircle')
  const [mode, setMode] = useState<Mode>('animated')
  const [size, setSize] = useState(200)

  const animatedProps =
    mode === 'solo' ? ({ context: 'solo' } as const) : ({ mode } as const)

  const source = useMemo(
    () => renderGlyphSvg({ seed, shape, size: 128, label: seed || undefined }),
    [seed, shape],
  )

  return (
    <div className="wrap">
      <header className="hero">
        <h1>Glyph Playground</h1>
        <p>
          Deterministic letter-creature avatars. Type a name to watch the letter
          goo-morph when its initial changes, the eyes blink-swap, and the flare
          gradient drift. The same seed always renders the same avatar.
        </p>
      </header>

      <div className="grid-main">
        <section className="card stage">
          <div className="avatar" key={mode + shape}>
            <AnimatedGlyph
              seed={seed}
              shape={shape}
              size={size}
              label={seed || 'no name'}
              {...animatedProps}
            />
          </div>
          <div className="hint">
            {mode === 'solo'
              ? 'Hover / focus the avatar to animate it.'
              : mode === 'static'
                ? 'Static frame — zero runtime JS.'
                : 'Edit the name below to trigger transitions.'}
          </div>
        </section>

        <section className="card controls">
          <div className="field">
            <label htmlFor="seed">Seed (name · email · id)</label>
            <input
              id="seed"
              className="seed-input"
              value={seed}
              placeholder="Type a name…"
              onChange={(e) => setSeed(e.target.value)}
              autoComplete="off"
              spellCheck={false}
            />
          </div>

          <div className="field">
            <label>Shape</label>
            <Chips
              value={shape}
              options={SHAPES.map((s) => ({ key: s, label: s }))}
              onChange={setShape}
            />
          </div>

          <div className="field">
            <label>Mode</label>
            <Chips value={mode} options={MODES} onChange={setMode} />
          </div>

          <div className="field">
            <label htmlFor="size">Size</label>
            <div className="row">
              <input
                id="size"
                type="range"
                min={64}
                max={320}
                step={8}
                value={size}
                onChange={(e) => setSize(Number(e.target.value))}
              />
              <span className="val">{size}px</span>
            </div>
          </div>
        </section>
      </div>

      <h2 className="section-title">Static vs. Animated (same identity)</h2>
      <div className="card compare">
        <div className="cell">
          <Glyph seed={seed} shape={shape} size={140} label={seed || 'no name'} />
          <span>&lt;Glyph&gt; · static · SSR-safe</span>
        </div>
        <div className="cell">
          <AnimatedGlyph seed={seed} shape={shape} size={140} mode="animated" label={seed || 'no name'} />
          <span>&lt;AnimatedGlyph&gt; · living</span>
        </div>
      </div>

      <h2 className="section-title">Gallery — click to load, hover to animate</h2>
      <div className="gallery">
        {SAMPLES.map((s, i) => (
          <div key={i} className="tile" onClick={() => setSeed(s)} role="button" tabIndex={0}>
            <AnimatedGlyph seed={s} shape={shape} size={84} context="solo" label={s || 'no name'} />
            <div className="name">{s || '(empty → placeholder)'}</div>
          </div>
        ))}
      </div>

      <details className="src">
        <summary>Static SVG source for “{seed || '(empty)'}”</summary>
        <pre>{source}</pre>
      </details>
    </div>
  )
}
