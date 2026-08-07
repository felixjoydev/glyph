#!/usr/bin/env node
/**
 * The `letterface` executable. Kept separate from `./cli` so importing the library
 * surface never runs a generation. Delegates to `run()`.
 */

import { run } from './cli/index'

run().then(
  (code) => {
    process.exitCode = code
  },
  (err: unknown) => {
    process.stderr.write(`letterface: ${err instanceof Error ? err.message : String(err)}\n`)
    process.exitCode = 1
  },
)
