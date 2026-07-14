import { defineConfig } from 'vitest/config'

/**
 * Node is the default environment (core, palette, geometry, CLI, determinism).
 * React component tests opt into jsdom per-file with a top-of-file pragma:
 *   // @vitest-environment jsdom
 */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['test/**/*.test.{ts,tsx}'],
    globals: false,
  },
})
