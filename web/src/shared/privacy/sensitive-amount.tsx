"use client"

// Masks a financial amount behind `@primecoderin/fast-ui-react`'s `Sensitive` blur filter when Privacy Mode is on,
// allowing the person to click or press Enter/Space to peek at a single figure without revealing the whole page.

import { Sensitive } from "@primecoderin/fast-ui-react"
import { useTranslations } from "next-intl"
import type { ReactNode } from "react"

import { cn } from "@/shared/lib/utils"

import { usePrivacyMode } from "./privacy-context"

interface SensitiveAmountProps {
  children: ReactNode
  className?: string
}

/** Wraps a monetary figure so global Privacy Mode blurs it with click/keyboard reveal-on-demand. */
export function SensitiveAmount({ children, className }: SensitiveAmountProps) {
  const { hidden } = usePrivacyMode()
  const t = useTranslations("common")
  // The unmasked figure uses the same box model as the masked one (an inline-flex wrapper around an inline-block),
  // so turning Privacy Mode on or off only blurs the text: it never changes line breaks or baselines.
  if (!hidden) {
    return (
      <span className={cn("inline-flex items-center", className)}>
        <span className="inline-block">{children}</span>
      </span>
    )
  }
  return (
    <Sensitive masked revealOnClick aria-label={t("privacy.revealAmount")} className={className}>
      {children}
    </Sensitive>
  )
}
