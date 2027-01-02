// Updates the browser tab `<link rel="icon">` SVG to match the active brand accent colour. Part of shared/theme
// (contains no CSS/theme logic — all CSS tokens and transitions come from @primecoderin/fast-ui-react).

import { renderBrandBadgeSvg } from "./brand-mark"
import { ACCENT_PALETTES, DEFAULT_ACCENT, type ThemeAccent } from "./theme-constants"

const DYNAMIC_FAVICON_ATTR = "data-accent-favicon"
const STATIC_FAVICON_PATH = "/favicon.svg"

function buildFaviconDataUrl(accent: ThemeAccent): string {
  const { iconStart, iconEnd, iconStroke } = ACCENT_PALETTES[accent]
  return `data:image/svg+xml,${encodeURIComponent(renderBrandBadgeSvg(iconStart, iconEnd, iconStroke))}`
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
