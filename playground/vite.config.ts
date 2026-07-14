import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))

// The playground runs against the library SOURCE (not dist) so edits hot-reload
// with no build step. `glyph` / `glyph/react` resolve to src for a realistic
// import experience.
export default defineConfig({
  root: here,
  plugins: [react()],
  resolve: {
    alias: {
      'glyph/react': resolve(here, '../src/react.ts'),
      glyph: resolve(here, '../src/index.ts'),
    },
  },
})
