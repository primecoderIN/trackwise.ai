"use client"

// Step 3 of the first-run welcome stepper: read-only review of chosen preferences before permanently locking
// `display_currency` (D235). Part of app/_frame/.

import { Lock } from "lucide-react"
import { useTranslations } from "next-intl"

import { LANGUAGES, type Language } from "@/shared/i18n"
import { formatCurrencyLabel, type SupportedCurrency } from "@/shared/lib/currencies"
import { useFormatters } from "@/shared/lib/use-formatters"

export interface WelcomeReviewProps {
  language: Language
  defaultCurrency: SupportedCurrency
  displayCurrency: SupportedCurrency
  timezone: string
  budgetLimit: string
  alreadyLocked: boolean
}

/** Read-only summary shown before the user confirms and permanently locks their display currency. */
export function WelcomeReviewStep({
  language,
  defaultCurrency,
  displayCurrency,
  timezone,
  budgetLimit,
  alreadyLocked,
}: WelcomeReviewProps) {
  const t = useTranslations("app")
  const { locale, formatMoney } = useFormatters()
  const trimmedBudget = budgetLimit.trim()
  const hasBudget = trimmedBudget !== "" && Number(trimmedBudget) > 0

  return (
    <div className="flex flex-col gap-3">
      <div>
        <p className="text-sm font-semibold text-fg">{t("welcome.reviewTitle")}</p>
        <p className="text-xs text-fg-secondary">{t("welcome.reviewDescription")}</p>
      </div>
      <dl className="divide-y divide-line rounded-lg border border-line bg-subtle text-sm">
        <ReviewRow label={t("welcome.reviewLanguage")} value={LANGUAGES[language].name} />
        <ReviewRow
          label={t("welcome.reviewDefaultCurrency")}
          value={formatCurrencyLabel(defaultCurrency, locale)}
          hint={t("welcome.reviewEditableHint")}
        />
        <ReviewRow
          label={
            <span className="inline-flex items-center gap-1.5">
              {t("welcome.reviewDisplayCurrency")}
              <Lock className="size-3.5 text-warning" aria-hidden="true" />
            </span>
          }
          value={formatCurrencyLabel(displayCurrency, locale)}
          hint={alreadyLocked ? t("welcome.displayCurrencyAlreadyLocked") : t("welcome.reviewLockedHint")}
          highlight
        />
        <ReviewRow label={t("welcome.reviewTimezone")} value={timezone} />
        <ReviewRow
          label={t("welcome.reviewBudget")}
          value={hasBudget ? formatMoney(trimmedBudget, displayCurrency) : t("welcome.reviewBudgetNone")}
        />
      </dl>
    </div>
  )
}

function ReviewRow({
  label,
  value,
  hint,
  highlight = false,
}: {
  label: React.ReactNode
  value: string
  hint?: string
  highlight?: boolean
}) {
  return (
    <div className={`flex flex-col gap-0.5 px-3.5 py-2.5 ${highlight ? "bg-warning/10" : ""}`}>
      <div className="flex items-center justify-between gap-3">
        <dt className="text-xs font-medium text-fg-secondary">{label}</dt>
        <dd className="text-end text-xs font-semibold text-fg">{value}</dd>
      </div>
      {hint && <p className="text-[11px] leading-snug text-fg-secondary">{hint}</p>}
    </div>
  )
}
