import { describe, it, expect } from 'vitest'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
  name: string
  type: string
  sideEffects: boolean
  bin: Record<string, string>
  exports: Record<string, unknown>
  dependencies?: Record<string, string>
  peerDependencies?: Record<string, string>
  peerDependenciesMeta?: Record<string, { optional?: boolean }>
  optionalDependencies?: Record<string, string>
}

const FORBIDDEN_IN_CORE = ['react', 'react-dom', 'motion', 'culori', '@resvg/resvg-js']

/** Recursively collect .ts/.tsx files under a directory. */
function walk(dir: string): string[] {
  if (!existsSync(dir)) return []
  const out: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) out.push(...walk(full))
    else if (/\.tsx?$/.test(entry.name)) out.push(full)
  }
  return out
}

/** Extract module specifiers from `import ... from '...'` / `export ... from '...'`. */
function importedModules(source: string): string[] {
  const specifiers: string[] = []
  const re = /(?:import|export)\s[^'"]*from\s*['"]([^'"]+)['"]/g
  const sideEffect = /import\s*['"]([^'"]+)['"]/g
  for (const m of source.matchAll(re)) if (m[1]) specifiers.push(m[1])
  for (const m of source.matchAll(sideEffect)) if (m[1]) specifiers.push(m[1])
  return specifiers
}

describe('package.json exports contract (U1)', () => {
  it('is an ESM package with side effects disabled', () => {
    expect(pkg.type).toBe('module')
    expect(pkg.sideEffects).toBe(false)
  })

  it('exposes exactly the three subpath surfaces plus package.json', () => {
    expect(Object.keys(pkg.exports).sort()).toEqual(['.', './cli', './package.json', './react'])
  })

  it('orders every subpath types-first with dual ESM/CJS resolution', () => {
    for (const key of ['.', './react', './cli'] as const) {
      const entry = pkg.exports[key] as {
        import: { types: string; default: string }
        require: { types: string; default: string }
      }
      // types-first inside each condition (attw's preferred, no-masquerade shape)
      expect(Object.keys(entry.import)[0]).toBe('types')
      expect(Object.keys(entry.require)[0]).toBe('types')
      expect(entry.import.types).toMatch(/\.d\.ts$/)
      expect(entry.require.types).toMatch(/\.d\.cts$/)
      expect(entry.import.default).toMatch(/\.js$/)
      expect(entry.require.default).toMatch(/\.cjs$/)
    }
  })

  it('declares the letterface bin pointing at the executable ESM output', () => {
    expect(pkg.bin.letterface).toBe('./dist/bin.js')
  })

  it('keeps React an optional peer and resvg an optional dependency', () => {
    expect(pkg.peerDependencies?.react).toBeTruthy()
    expect(pkg.peerDependenciesMeta?.react?.optional).toBe(true)
    expect(pkg.peerDependenciesMeta?.['react-dom']?.optional).toBe(true)
    expect(pkg.optionalDependencies?.['@resvg/resvg-js']).toBeTruthy()
  })

  it('has no hard runtime dependencies (core stays dependency-free)', () => {
    expect(pkg.dependencies ?? {}).toEqual({})
  })
})

describe('core module graph stays framework-free (U1)', () => {
  it('src/index.ts and src/core/* never import react, motion, culori, or resvg', () => {
    const coreFiles = [join(root, 'src/index.ts'), ...walk(join(root, 'src/core')), ...walk(join(root, 'src/assets'))]
    for (const file of coreFiles) {
      const mods = importedModules(readFileSync(file, 'utf8'))
      for (const mod of mods) {
        const base = mod.replace(/^node:/, '').split('/')[0]
        expect(FORBIDDEN_IN_CORE, `${file} imports forbidden module "${mod}"`).not.toContain(base)
      }
    }
  })
})

describe('build output (U1)', () => {
  const dist = join(root, 'dist')
  const built = existsSync(dist)

  it.runIf(built)('emits index/react/cli in both ESM and CJS with declarations', () => {
    const expected = [
      'index.js',
      'index.cjs',
      'index.d.ts',
      'index.d.cts',
      'react.js',
      'react.cjs',
      'react.d.ts',
      'react.d.cts',
      'cli.js',
      'cli.cjs',
      'cli.d.ts',
      'cli.d.cts',
    ]
    const actual = new Set(readdirSync(dist))
    for (const f of expected) expect(actual, `dist/${f} missing`).toContain(f)
  })

  it.runIf(built)('does not bundle react or motion into the core entry', () => {
    const core = readFileSync(join(dist, 'index.js'), 'utf8')
    expect(core).not.toMatch(/from\s*["']react["']/)
    expect(core).not.toMatch(/from\s*["']motion/)
  })

  it.runIf(built)('preserves the bin shebang', () => {
    expect(readFileSync(join(dist, 'bin.js'), 'utf8').startsWith('#!/usr/bin/env node')).toBe(true)
  })

  it.runIf(built)('marks the ./react entry as a "use client" boundary (and only it)', () => {
    for (const f of ['react.js', 'react.cjs']) {
      expect(readFileSync(join(dist, f), 'utf8')).toMatch(/^['"]use client['"];/)
    }
    for (const f of ['index.js', 'cli.js']) {
      expect(readFileSync(join(dist, f), 'utf8')).not.toContain('use client')
    }
  })
})
