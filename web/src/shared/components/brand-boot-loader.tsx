// Full-viewport theme-aware animated bootstrap loader used during cold starts, session checks, and initial auth
// hydration. Reads live CSS theme tokens (`--primary`, `--on-primary`, `--background`, `--foreground`) stamped by
// `THEME_BOOT_SCRIPT` before first paint so all 6 accents and Light/Dark modes match immediately with zero flash.
// Safe in both Server and Client Components. Part of shared/components/.

import { APP_NAME } from "@/shared/config/app"

import { BrandLogo } from "./brand-logo"

interface BrandBootLoaderProps {
  /** Localized status caption displayed softly under the wordmark and announced politely to assistive technology. */
  label?: string
}

const DOT_INDEX = APP_NAME.lastIndexOf(".")
const WORDMARK_ROOT = DOT_INDEX > 0 ? APP_NAME.slice(0, DOT_INDEX) : APP_NAME
const WORDMARK_SUFFIX = DOT_INDEX > 0 ? APP_NAME.slice(DOT_INDEX) : ""

/** Animated orbital brand loader tracking the active light/dark mode and accent palette from frame 1. */
export function BrandBootLoader({ label }: BrandBootLoaderProps) {
  return (
    <output
      aria-live="polite"
      className="relative flex min-h-dvh w-full flex-col items-center justify-center overflow-hidden bg-background px-6 text-foreground"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_42%,color-mix(in_oklch,var(--primary)_14%,transparent),transparent_58%)]"
      />

      <div className="relative z-10 flex flex-col items-center gap-4">
        <div className="relative flex size-20 items-center justify-center">
          <svg
            aria-hidden="true"
            viewBox="0 0 80 80"
            fill="none"
            className="boot-loader-orbit absolute inset-0 size-full"
          >
            <circle cx="40" cy="40" r="36" stroke="var(--primary)" strokeOpacity="0.16" strokeWidth="2.2" />
            <path d="M40 4 A36 36 0 0 1 76 40" stroke="var(--primary)" strokeWidth="2.8" strokeLinecap="round" />
            <path
              d="M40 76 A36 36 0 0 1 11 61"
              stroke="var(--primary)"
              strokeOpacity="0.48"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </svg>
          <BrandLogo
            size="lg"
            animateSpark
            className="boot-loader-float shadow-[0_10px_26px_-6px_color-mix(in_oklch,var(--primary)_50%,transparent)]"
          />
        </div>

        <div className="flex flex-col items-center gap-2 text-center">
          <p className="text-base font-bold tracking-tight text-foreground">
            {WORDMARK_ROOT}
            {WORDMARK_SUFFIX && <span className="text-primary">{WORDMARK_SUFFIX}</span>}
          </p>
          <div className="relative h-1 w-32 overflow-hidden rounded-full bg-primary/20" aria-hidden="true">
            <div className="boot-loader-shimmer absolute inset-y-0 left-0 w-1/2 rounded-full bg-linear-to-r from-primary/65 via-primary to-primary-hover" />
          </div>
          {label && <span className="text-xs text-muted-foreground">{label}</span>}
        </div>
      </div>
    </output>
  )
}
