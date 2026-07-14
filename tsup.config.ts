import { defineConfig } from 'tsup'

/**
 * Multi-entry build for the three subpath surfaces:
 *   .        -> src/index.ts   (zero-dependency core)
 *   ./react  -> src/react.ts   (React wrapper; static + opt-in animated)
 *   ./cli    -> src/cli.ts     (batch SVG/PNG generator, `bin`)
 *
 * Emits dual ESM (`.js`) + CJS (`.cjs`) with per-format declarations
 * (`.d.ts` / `.d.cts`). `react`, `react-dom`, `@resvg/resvg-js`, and `motion`
 * stay external so the core graph never bundles a framework or native module.
 *
 * `preserveDirective` keeps the `"use client"` banner on the React chunk that
 * carries it (the animated layer) — esbuild strips directives by default, and
 * RSC needs it to survive into `dist`.
 */
export default defineConfig({
  entry: {
    index: 'src/index.ts',
    react: 'src/react.ts',
    cli: 'src/cli.ts',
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
    // Preserve top-level directives ("use client") on the chunks that declare them.
    options.legalComments = 'none'
  },
})
