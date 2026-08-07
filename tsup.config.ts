import { defineConfig } from 'tsup'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

/**
 * Multi-entry build for the three subpath surfaces:
 *   .        -> src/index.ts   (zero-dependency core; universal / RSC / zero-JS)
 *   ./react  -> src/react.ts   (React components; a client boundary)
 *   ./cli    -> src/cli.ts     (batch SVG/PNG generator, `bin`)
 *
 * Emits dual ESM (`.js`) + CJS (`.cjs`) with per-format declarations
 * (`.d.ts` / `.d.cts`). `react`, `react-dom`, `@resvg/resvg-js`, and `motion`
 * stay external so the core graph never bundles a framework or native module.
 *
 * The `./react` entry co-bundles `<LetterfaceProvider>` (a React context, hence a
 * client feature) with the components, so the whole entry is a `"use client"`
 * boundary — injected below because esbuild strips top-level directives while
 * bundling. Consumers who want zero client JS (dense lists, no-JS contexts, RSC)
 * use the core `renderLetterfaceSvg()` string instead.
 */

async function prependUseClient(): Promise<void> {
  const dist = join(process.cwd(), 'dist')
  for (const file of ['react.js', 'react.cjs']) {
    const path = join(dist, file)
    const source = await readFile(path, 'utf8')
    if (!source.startsWith("'use client'") && !source.startsWith('"use client"')) {
      await writeFile(path, `'use client';\n${source}`, 'utf8')
    }
  }
}

export default defineConfig({
  entry: {
    index: 'src/index.ts',
    react: 'src/react.ts',
    cli: 'src/cli.ts',
    bin: 'src/bin.ts',
  },
  format: ['esm', 'cjs'],
  target: 'es2022',
  platform: 'neutral',
  tsconfig: 'tsconfig.build.json',
  dts: true,
  clean: true,
  sourcemap: true,
  treeshake: true,
  splitting: true,
  outExtension({ format }) {
    return { js: format === 'cjs' ? '.cjs' : '.js' }
  },
  external: [
    'react',
    'react-dom',
    'react/jsx-runtime',
    '@resvg/resvg-js',
    'motion',
    'motion/react',
    /^node:/,
  ],
  esbuildOptions(options) {
    options.legalComments = 'none'
    // esbuild warns on (and strips) top-level "use client"; we re-add it in
    // onSuccess, so silence the noise here.
    options.logOverride = { 'ignored-directive': 'silent' }
  },
  async onSuccess() {
    await prependUseClient()
  },
})
