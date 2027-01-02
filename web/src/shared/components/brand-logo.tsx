// Shared trackwise.ai brand mark glyph and squircle badge component built from `shared/theme/brand-mark.ts`.
// Part of shared/components; consumed by the sidebar, mobile top bar, auth shell, public header/footer, welcome
// dialog, and BrandBootLoader so every surface uses one exact vector logo that tracks the active theme accent.

import { cn } from "@/shared/lib/utils"
import { BRAND_MARK_PATHS, BRAND_MARK_STROKES, BRAND_MARK_VIEWBOX } from "@/shared/theme/brand-mark"

/** Standardized square badge sizes for `<BrandLogo />`. */
export type BrandLogoSize = "xs" | "sm" | "md" | "lg"

const BADGE_SIZE_CLASSES: Record<BrandLogoSize, string> = {
  xs: "size-7 rounded-md",
  sm: "size-8 rounded-lg",
  md: "size-12 rounded-2xl",
  lg: "size-13 rounded-[0.95rem]",
}

const GLYPH_SIZE_CLASSES: Record<BrandLogoSize, string> = {
  xs: "size-4",
  sm: "size-4.5",
  md: "size-6",
  lg: "size-7",
}

interface BrandMarkGlyphProps {
  /** Extra classes (e.g. `size-4 text-primary`). */
  className?: string
  /** Gently pulses the top-right AI spark (used inside `BrandBootLoader`). */
  animateSpark?: boolean
}

/** Standalone monochrome SVG glyph of the trackwise.ai Pulse + AI Spark logo mark. */
export function BrandMarkGlyph({ className, animateSpark = false }: BrandMarkGlyphProps) {
  return (
    <svg viewBox={BRAND_MARK_VIEWBOX} fill="none" aria-hidden="true" className={cn("size-4 shrink-0", className)}>
      <path
        d={BRAND_MARK_PATHS.pulse}
        stroke="currentColor"
        strokeWidth={BRAND_MARK_STROKES.pulse}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d={BRAND_MARK_PATHS.arrow}
        stroke="currentColor"
        strokeWidth={BRAND_MARK_STROKES.arrow}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d={BRAND_MARK_PATHS.spark} fill="currentColor" className={animateSpark ? "boot-loader-spark" : undefined} />
    </svg>
  )
}

interface BrandLogoProps {
  /** Visual badge scale matching header (`xs`/`sm`), auth (`md`), or bootstrap loader (`lg`) contexts. */
  size?: BrandLogoSize
  /** Gently pulses the top-right AI spark (used inside `BrandBootLoader`). */
  animateSpark?: boolean
  /** Extra classes merged onto the outer squircle badge. */
  className?: string
}

/** Rounded primary-accent badge housing the trackwise.ai Pulse + AI Spark brand mark. */
export function BrandLogo({ size = "xs", animateSpark = false, className }: BrandLogoProps) {
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center bg-primary text-on-primary shadow-primary",
        BADGE_SIZE_CLASSES[size],
        className,
      )}
    >
      <BrandMarkGlyph className={GLYPH_SIZE_CLASSES[size]} animateSpark={animateSpark} />
    </span>
  )
}
