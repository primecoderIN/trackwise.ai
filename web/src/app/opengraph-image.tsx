// Open Graph and X card preview image for trackwise.ai, generated at build time by Next.js (`next/og`, Phase 29).
// Part of the app composition (app/opengraph-image.tsx). Uses global, consumer-friendly branding and highlights.

import { ImageResponse } from "next/og"

import { APP_DESCRIPTION, APP_NAME } from "@/shared/config/app"
import { BRAND_MARK_PATHS, BRAND_MARK_STROKES, BRAND_MARK_VIEWBOX } from "@/shared/theme/brand-mark"
import { BRAND_HERO_GRADIENT, DEFAULT_BRAND_PALETTE } from "@/shared/theme/theme-constants"

/** Alt text for the generated social preview image. */
export const alt = `${APP_NAME} — ${APP_DESCRIPTION}`

/** Standard Open Graph 1200x630 dimensions. */
export const size = { width: 1200, height: 630 }

/** PNG media type for Open Graph compatibility. */
export const contentType = "image/png"

/** Renders trackwise.ai's global Open Graph card image. */
export default function Image() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "72px",
        background: `linear-gradient(135deg, ${BRAND_HERO_GRADIENT.from} 0%, ${BRAND_HERO_GRADIENT.via} 55%, ${BRAND_HERO_GRADIENT.to} 100%)`,
        color: "#f8fafc",
        fontFamily: "sans-serif",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "16px", fontSize: "36px", fontWeight: 700 }}>
        <div
          style={{
            width: "52px",
            height: "52px",
            borderRadius: "14px",
            background: `linear-gradient(135deg, ${DEFAULT_BRAND_PALETTE.iconStart} 0%, ${DEFAULT_BRAND_PALETTE.iconEnd} 100%)`,
            color: DEFAULT_BRAND_PALETTE.iconStroke,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <svg width="30" height="30" viewBox={BRAND_MARK_VIEWBOX} fill="none">
            <path
              d={BRAND_MARK_PATHS.pulse}
              stroke={DEFAULT_BRAND_PALETTE.iconStroke}
              strokeWidth={BRAND_MARK_STROKES.pulse}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={BRAND_MARK_PATHS.arrow}
              stroke={DEFAULT_BRAND_PALETTE.iconStroke}
              strokeWidth={BRAND_MARK_STROKES.arrow}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path d={BRAND_MARK_PATHS.spark} fill={DEFAULT_BRAND_PALETTE.iconStroke} />
          </svg>
        </div>
        <span>{APP_NAME}</span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: "20px", maxWidth: "960px" }}>
        <div style={{ fontSize: "58px", fontWeight: 700, lineHeight: 1.15 }}>
          AI Expense Tracker, Bill Splitting & Monthly Budgets
        </div>
        <div style={{ fontSize: "26px", color: "#cbd5e1", lineHeight: 1.4 }}>{APP_DESCRIPTION}</div>
      </div>
      <div style={{ display: "flex", gap: "24px", fontSize: "22px", color: "#e2e8f0" }}>
        <span>• AI Assistant & Receipts</span>
        <span>• Personal & Shared Splits</span>
        <span>• Monthly Budgets</span>
        <span>• English & Hindi</span>
      </div>
    </div>,
    size,
  )
}
