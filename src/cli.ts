#!/usr/bin/env node
/**
 * Glyph CLI — the `./cli` subpath and the `glyph` bin.
 *
 * Batch pipeline: one seed or many (file / stdin) become deterministic SVG/PNG
 * files for no-JS contexts (F3). Real implementation lands in U7.
 */

/** Entry point for the `glyph` bin. Wired up in U7. */
export function run(argv: readonly string[] = process.argv.slice(2)): void {
  void argv
  process.stderr.write('glyph: CLI not yet implemented (U7)\n')
  process.exitCode = 1
}

run()
