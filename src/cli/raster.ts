/**
 * SVG → PNG rasterization (U7) via `@resvg/resvg-js`.
 *
 * resvg reproduces native SVG filters and is cross-platform deterministic; it
 * writes no timestamps/metadata, so the same SVG at the same size yields
 * byte-identical PNG bytes (the golden PNG-hash corpus in U10 depends on this).
 *
 * resvg is an optional dependency loaded lazily, so `--format svg` works even
 * when it is not installed.
 */

/** Rasterize an SVG string to a PNG buffer at an exact integer pixel width. */
export async function rasterizeToPng(svg: string, pixelSize: number): Promise<Uint8Array> {
  let Resvg: typeof import('@resvg/resvg-js').Resvg
  try {
    ;({ Resvg } = await import('@resvg/resvg-js'))
  } catch {
    throw new Error(
      'letterface: PNG output needs the optional dependency "@resvg/resvg-js". Install it with `npm i @resvg/resvg-js`, or use --format svg.',
    )
  }

  const resvg = new Resvg(svg, {
    // Render at an exact pixel width; the viewBox is square so height matches.
    fitTo: { mode: 'width', value: pixelSize },
    // The background (incl. transparent) is baked into the SVG, so leave it unset.
  })
  return resvg.render().asPng()
}
