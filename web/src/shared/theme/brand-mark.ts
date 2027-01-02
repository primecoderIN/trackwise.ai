// Single source of truth for the trackwise.ai custom brand logo geometry (Concept A: Pulse + AI Spark).
// Used by BrandLogo (React UI), favicon-sync.ts (dynamic theme tab icon), app/_seo/brand-icon.tsx (PNG/PWA icons),
// and app/opengraph-image.tsx (social preview card). Part of shared/theme/.

/** Standard square SVG viewBox used by the brand mark. */
export const BRAND_MARK_VIEWBOX = "0 0 24 24"

/** Primary ascending W-pulse stroke path representing tracked spending momentum. */
export const BRAND_MARK_PULSE_PATH = "M3.5 17.5L8.5 12.2L12.8 16.2L19.2 8.2"

/** Crisp upper-right arrow head completing the upward trend trajectory. */
export const BRAND_MARK_ARROW_PATH = "M15.2 8.2H19.3V12.3"

/** Four-point AI star spark positioned at the top-right apex. */
export const BRAND_MARK_SPARK_PATH = "M19.2 2.4L20.05 4.35L22 5.2L20.05 6.05L19.2 8L18.35 6.05L16.4 5.2L18.35 4.35Z"

/** Grouped vector paths consumed by React JSX and `next/og` Satori renderers. */
export const BRAND_MARK_PATHS = {
  pulse: BRAND_MARK_PULSE_PATH,
  arrow: BRAND_MARK_ARROW_PATH,
  spark: BRAND_MARK_SPARK_PATH,
} as const

/** Stroke widths tuned so the mark stays crisp from 16px favicons up to 512px PWA icons. */
export const BRAND_MARK_STROKES = {
  pulse: 2.5,
  arrow: 2.4,
} as const

/** Builds the raw inner SVG elements string for `BRAND_MARK_PATHS` in the requested monochrome `stroke` colour. */
export function renderBrandMarkSvgInner(stroke: string): string {
  return (
    `<path d="${BRAND_MARK_PULSE_PATH}" stroke="${stroke}" stroke-width="${BRAND_MARK_STROKES.pulse}" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="${BRAND_MARK_ARROW_PATH}" stroke="${stroke}" stroke-width="${BRAND_MARK_STROKES.arrow}" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="${BRAND_MARK_SPARK_PATH}" fill="${stroke}"/>`
  )
}

/** Builds a complete 32x32 rounded gradient badge SVG data string for browser tab favicons. */
export function renderBrandBadgeSvg(iconStart: string, iconEnd: string, iconStroke: string): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" fill="none">` +
    `<defs><linearGradient id="trackwise-badge" x1="2" y1="2" x2="30" y2="30" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="${iconStart}"/>` +
    `<stop offset="100%" stop-color="${iconEnd}"/>` +
    `</linearGradient></defs>` +
    `<rect x="1" y="1" width="30" height="30" rx="8" fill="url(#trackwise-badge)"/>` +
    `<g transform="translate(6 6) scale(0.833333)">${renderBrandMarkSvgInner(iconStroke)}</g>` +
    `</svg>`
  )
}
