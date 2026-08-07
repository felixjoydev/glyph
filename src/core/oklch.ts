/**
 * Inlined color math (U3) — zero dependency.
 *
 * OKLCH is the authoring space (perceptual lightness for the flare and the
 * legibility floor); the emitted SVG carries only sRGB hex, because rasterizers
 * and no-JS contexts don't parse `oklch()`. The Oklab↔linear-sRGB matrices are
 * Björn Ottosson's; APCA is the legibility signal (WCAG 2 is the documented
 * fallback, not used here).
 *
 * Byte-determinism: the emitted hex is quantized with one fixed rule —
 * `round(clamp01(channel) * 255)` — which matches `culori`'s rounding, so the
 * SVG string is byte-identical across JS engines/arches for practical inputs.
 * A differential test vs `culori` (U10) guards the rest.
 */

/** A color in OKLCH: L in [0,1], C ≥ 0 (chroma), H in degrees. */
export interface OklchColor {
  readonly L: number
  readonly C: number
  readonly H: number
}

/** An sRGB triple with gamma-encoded channels in [0,1]. */
export type Srgb = readonly [number, number, number]

function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x
}

/** The fixed engine-independent 8-bit quantization rule (matches culori). */
function quantize8(x: number): number {
  return Math.round(clamp01(x) * 255)
}

/** Linear-light channel → gamma-encoded sRGB (IEC 61966-2-1). */
function linearToGamma(c: number): number {
  return c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055
}

/** OKLCH → linear-light sRGB (may be out of [0,1] when out of gamut). */
function oklchToLinearSrgb(L: number, C: number, H: number): [number, number, number] {
  const hRad = (H * Math.PI) / 180
  const a = C * Math.cos(hRad)
  const b = C * Math.sin(hRad)

  const l_ = L + 0.3963377774 * a + 0.2158037573 * b
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b
  const s_ = L - 0.0894841775 * a - 1.291485548 * b

  const l = l_ * l_ * l_
  const m = m_ * m_ * m_
  const s = s_ * s_ * s_

  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
}

const GAMUT_EPS = 1e-4

function inGamut([r, g, b]: readonly [number, number, number]): boolean {
  return (
    r >= -GAMUT_EPS &&
    r <= 1 + GAMUT_EPS &&
    g >= -GAMUT_EPS &&
    g <= 1 + GAMUT_EPS &&
    b >= -GAMUT_EPS &&
    b <= 1 + GAMUT_EPS
  )
}

/**
 * Reduce chroma (preserving L and H) until the color fits in sRGB. Deterministic
 * fixed-iteration binary search — the perceptually recommended gamut map.
 */
function gamutClampChroma(L: number, C: number, H: number): number {
  if (inGamut(oklchToLinearSrgb(L, C, H))) return C
  let lo = 0
  let hi = C
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2
    if (inGamut(oklchToLinearSrgb(L, mid, H))) lo = mid
    else hi = mid
  }
  return lo
}

/** OKLCH → gamma-encoded sRGB in [0,1], gamut-clamped by chroma reduction. */
export function oklchToSrgb(color: OklchColor): Srgb {
  const C = gamutClampChroma(color.L, color.C, color.H)
  const [lr, lg, lb] = oklchToLinearSrgb(color.L, C, color.H)
  return [clamp01(linearToGamma(lr)), clamp01(linearToGamma(lg)), clamp01(linearToGamma(lb))]
}

/** sRGB (0..1) → `#rrggbb` via the fixed quantization rule. */
export function srgbToHex([r, g, b]: Srgb): string {
  const hex = (n: number): string => quantize8(n).toString(16).padStart(2, '0')
  return `#${hex(r)}${hex(g)}${hex(b)}`
}

/** OKLCH → `#rrggbb` (never emits an `oklch()` string). */
export function oklchToHex(color: OklchColor): string {
  return srgbToHex(oklchToSrgb(color))
}

/** `#rrggbb` → sRGB (0..1). Useful for feeding hex back into APCA. */
export function hexToSrgb(hex: string): Srgb {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (m === null) throw new RangeError(`letterface: not a 6-digit hex color: ${hex}`)
  const int = Number.parseInt(m[1]!, 16)
  return [((int >> 16) & 0xff) / 255, ((int >> 8) & 0xff) / 255, (int & 0xff) / 255]
}

/** Gamma-encoded sRGB channel → linear-light (inverse of `linearToGamma`). */
function gammaToLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
}

/**
 * sRGB (0..1, gamma-encoded) → OKLCH — the inverse of `oklchToSrgb`, using
 * Björn Ottosson's linear-sRGB→Oklab matrices. Lets a caller-supplied brand hex
 * be read as an OKLCH hue so custom palettes plug into the same engine.
 */
export function srgbToOklch([r, g, b]: Srgb): OklchColor {
  const lr = gammaToLinear(r)
  const lg = gammaToLinear(g)
  const lb = gammaToLinear(b)
  const l = 0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb
  const m = 0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb
  const s = 0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb
  const l_ = Math.cbrt(l)
  const m_ = Math.cbrt(m)
  const s_ = Math.cbrt(s)
  const L = 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_
  const a = 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_
  const bAxis = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_
  const C = Math.sqrt(a * a + bAxis * bAxis)
  let H = (Math.atan2(bAxis, a) * 180) / Math.PI
  if (H < 0) H += 360
  return { L, C, H }
}

/** `#rrggbb` → OKLCH. */
export function hexToOklch(hex: string): OklchColor {
  return srgbToOklch(hexToSrgb(hex))
}

/** Interpolate two OKLCH colors (hue along the shortest arc). */
export function mixOklch(a: OklchColor, b: OklchColor, t: number): OklchColor {
  let dh = ((b.H - a.H) % 360 + 540) % 360 - 180 // shortest signed hue delta
  return {
    L: a.L + (b.L - a.L) * t,
    C: a.C + (b.C - a.C) * t,
    H: a.H + dh * t,
  }
}

// ---------------------------------------------------------------------------
// APCA (Accessible Perceptual Contrast Algorithm), APCA-W3 0.1.9 constants.
// The legibility design signal for the white mark (R7). Returns Lc; magnitude
// |Lc| ≥ ~60 is the letterface target.
// ---------------------------------------------------------------------------

const APCA = {
  mainTRC: 2.4,
  Rco: 0.2126729,
  Gco: 0.7151522,
  Bco: 0.072175,
  blkThrs: 0.022,
  blkClmp: 1.414,
  deltaYmin: 0.0005,
  loClip: 0.1,
  scale: 1.14,
  normBG: 0.56,
  normTXT: 0.57,
  revTXT: 0.62,
  revBG: 0.65,
  loBoWoffset: 0.027,
  loWoBoffset: 0.027,
} as const

/** sRGB (0..1) → APCA screen luminance Y. */
function apcaLuminance([r, g, b]: Srgb): number {
  return (
    APCA.Rco * Math.pow(r, APCA.mainTRC) +
    APCA.Gco * Math.pow(g, APCA.mainTRC) +
    APCA.Bco * Math.pow(b, APCA.mainTRC)
  )
}

/**
 * APCA lightness contrast (Lc) of `text` over `bg`. Negative for light-on-dark
 * (Letterface's white-mark case); callers use the magnitude.
 */
export function apcaLc(text: Srgb, bg: Srgb): number {
  let txtY = apcaLuminance(text)
  let bgY = apcaLuminance(bg)

  txtY = txtY > APCA.blkThrs ? txtY : txtY + Math.pow(APCA.blkThrs - txtY, APCA.blkClmp)
  bgY = bgY > APCA.blkThrs ? bgY : bgY + Math.pow(APCA.blkThrs - bgY, APCA.blkClmp)

  if (Math.abs(bgY - txtY) < APCA.deltaYmin) return 0

  let out: number
  if (bgY > txtY) {
    // normal polarity: darker text on lighter bg
    const sapc = (Math.pow(bgY, APCA.normBG) - Math.pow(txtY, APCA.normTXT)) * APCA.scale
    out = sapc < APCA.loClip ? 0 : sapc - APCA.loBoWoffset
  } else {
    // reverse polarity: lighter text on darker bg (white mark)
    const sapc = (Math.pow(bgY, APCA.revBG) - Math.pow(txtY, APCA.revTXT)) * APCA.scale
    out = sapc > -APCA.loClip ? 0 : sapc + APCA.loWoBoffset
  }
  return out * 100
}

/** White sRGB, the fixed mark color (R4). */
export const WHITE: Srgb = [1, 1, 1]
