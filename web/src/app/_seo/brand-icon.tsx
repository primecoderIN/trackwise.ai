// Shared vector artwork rendered into PNG favicons and PWA icons by app/icon.tsx and app/apple-icon.tsx (`next/og`).
// Matches the trackwise.ai Wallet badge shown across the header, sidebar, and Open Graph card.

import { ImageResponse } from "next/og"

import { DEFAULT_BRAND_PALETTE } from "@/shared/theme/theme-constants"

/** Visual options when rendering the square trackwise.ai brand icon PNG. */
export interface BrandIconOptions {
  /**
   * When true, fills the square canvas edge-to-edge with no transparent rounded corners and scales the Wallet glyph
   * inside the W3C 80% safe zone (required for Android maskable adaptive icons and clean iOS home-screen masking).
   */
  maskable?: boolean
}

const STANDARD_GLYPH_RATIO = 0.6
const MASKABLE_GLYPH_RATIO = 0.48
const STANDARD_RADIUS_RATIO = 0.24

/** Render the teal Wallet badge (matching the default website theme) as an `ImageResponse` PNG at `boxSize`. */
export function renderBrandIcon(boxSize: number, options?: BrandIconOptions): ImageResponse {
  const maskable = options?.maskable ?? false
  const iconSize = Math.round(boxSize * (maskable ? MASKABLE_GLYPH_RATIO : STANDARD_GLYPH_RATIO))
  const radius = maskable ? 0 : Math.round(boxSize * STANDARD_RADIUS_RATIO)
  const { iconStart, iconEnd, iconStroke } = DEFAULT_BRAND_PALETTE
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        borderRadius: `${radius}px`,
        background: `linear-gradient(135deg, ${iconStart} 0%, ${iconEnd} 100%)`,
      }}
    >
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 24 24"
        fill="none"
        stroke={iconStroke}
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1" />
        <path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4" />
      </svg>
    </div>,
    { width: boxSize, height: boxSize },
  )
}
