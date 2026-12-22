// Build-time 180x180 full-bleed Apple touch icon generated via Next.js App Router (`app/apple-icon.tsx`).
// Rendered edge-to-edge without transparent corners so iOS applies its native squircle mask cleanly.

import { renderBrandIcon } from "./_seo/brand-icon"

/** Dimensions of the generated Apple home-screen / bookmark icon. */
export const size = { width: 180, height: 180 }

/** MIME content type for the generated Apple icon. */
export const contentType = "image/png"

/** Render trackwise.ai's full-bleed 180x180 Apple touch icon. */
export default function AppleIcon() {
  return renderBrandIcon(size.width, { maskable: true })
}
