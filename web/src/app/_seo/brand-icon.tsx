// Shared vector artwork rendered into PNG favicons and PWA icons by app/icon.tsx and app/apple-icon.tsx (`next/og`).
// Matches the trackwise.ai Pulse + AI Spark brand badge shown across the header, sidebar, and Open Graph card.

import { ImageResponse } from "next/og"

import { BRAND_MARK_PATHS, BRAND_MARK_STROKES, BRAND_MARK_VIEWBOX } from "@/shared/theme/brand-mark"
import { DEFAULT_BRAND_PALETTE } from "@/shared/theme/theme-constants"

/** Visual options when rendering the square trackwise.ai brand icon PNG. */
export interface BrandIconOptions {
  /**
   * When true, fills the square canvas edge-to-edge with no transparent rounded corners and scales the logo mark
   * inside the W3C 80% safe zone (required for Android maskable adaptive icons and clean iOS home-screen masking).
   */
  maskable?: boolean
}

const STANDARD_GLYPH_RATIO = 0.6
const MASKABLE_GLYPH_RATIO = 0.48
const STANDARD_RADIUS_RATIO = 0.24

/** Render the teal Pulse + AI Spark badge (matching the default website theme) as an `ImageResponse` PNG. */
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
      <svg width={iconSize} height={iconSize} viewBox={BRAND_MARK_VIEWBOX} fill="none">
        <path
          d={BRAND_MARK_PATHS.pulse}
          stroke={iconStroke}
          strokeWidth={BRAND_MARK_STROKES.pulse}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d={BRAND_MARK_PATHS.arrow}
          stroke={iconStroke}
          strokeWidth={BRAND_MARK_STROKES.arrow}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d={BRAND_MARK_PATHS.spark} fill={iconStroke} />
      </svg>
    </div>,
    { width: boxSize, height: boxSize },
  )
}
