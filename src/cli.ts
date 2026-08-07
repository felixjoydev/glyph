/**
 * Letterface CLI library surface — the `./cli` subpath.
 *
 * Exposes the batch generator as importable functions (for programmatic use).
 * The executable `letterface` bin lives in `./bin` so importing this module never
 * triggers a generation run.
 */

export { run, generate, parseCli, outputHash } from './cli/index'
export type { CliOptions, GenerateResult, ManifestEntry, ParsedCli, Format } from './cli/index'
export { rasterizeToPng } from './cli/raster'
