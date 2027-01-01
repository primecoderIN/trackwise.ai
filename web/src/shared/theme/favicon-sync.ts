// Updates the browser tab `<link rel="icon">` SVG to match the active brand accent colour. Part of shared/theme
// (contains no CSS/theme logic — all CSS tokens and transitions come from @primecoderin/fast-ui-react).

import { ACCENT_PALETTES, DEFAULT_ACCENT, type ThemeAccent } from "./theme-constants"

const DYNAMIC_FAVICON_ATTR = "data-accent-favicon"
const STATIC_FAVICON_PATH = "/favicon.svg"

function buildFaviconDataUrl(accent: ThemeAccent): string {
  const { iconStart, iconEnd, iconStroke } = ACCENT_PALETTES[accent]
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" fill="none">` +
    `<defs><linearGradient id="g" x1="2" y1="2" x2="30" y2="30" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0%" stop-color="${iconStart}"/>` +
    `<stop offset="100%" stop-color="${iconEnd}"/>` +
    `</linearGradient></defs>` +
    `<rect x="1" y="1" width="30" height="30" rx="8" fill="url(#g)"/>` +
    `<g transform="translate(6 6) scale(0.833333)" stroke="${iconStroke}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">` +
    `<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/>` +
    `<path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>` +
    `</g></svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

/**
 * Keeps the live browser tab favicon matched to `accent` by managing an unmanaged `<link rel="icon">` at the end of
 * `<head>` (never mutating React-managed metadata nodes).
 */
export function syncAccentFavicon(accent: ThemeAccent): void {
  if (typeof document === "undefined") return
  const existing = document.head.querySelector<HTMLLinkElement>(`link[${DYNAMIC_FAVICON_ATTR}]`)
  if (accent === DEFAULT_ACCENT) {
    if (existing) existing.href = STATIC_FAVICON_PATH
    return
  }
  const href = buildFaviconDataUrl(accent)
  if (existing) {
    if (existing.href !== href) existing.href = href
    return
  }
  const link = document.createElement("link")
  link.rel = "icon"
  link.type = "image/svg+xml"
  link.setAttribute(DYNAMIC_FAVICON_ATTR, "true")
  link.href = href
  document.head.append(link)
}
