"use client"

// Shared locale-aware currency amount input built on `@primecoderin/fast-ui-react`'s `CurrencyField`.
// Converts cleanly between exact fixed-precision decimal strings (used by forms & backend API contracts) and
// `CurrencyField`'s numeric model using `CURRENCY_EXPONENTS` and the active next-intl locale.

import { CurrencyField, type CurrencyFieldProps } from "@primecoderin/fast-ui-react"

import { CURRENCY_EXPONENTS, DEFAULT_CURRENCY } from "@/shared/api/contracts.gen"
import { LANGUAGES, useLanguage } from "@/shared/i18n"

const DEFAULT_EXPONENT = 2
const EXPONENTS: Readonly<Record<string, number>> = CURRENCY_EXPONENTS

function precisionFor(currency: string): number {
  return Object.hasOwn(EXPONENTS, currency) ? EXPONENTS[currency] : DEFAULT_EXPONENT
}

function parseAmountString(value: string): number | null {
  const trimmed = value.trim()
  if (!trimmed) return null
  const numeric = Number(trimmed)
  return Number.isFinite(numeric) ? numeric : null
}

export interface MoneyInputProps extends Omit<
  CurrencyFieldProps,
  "value" | "onValueChange" | "locale" | "precision" | "allowNegative" | "min"
> {
  /** Exact decimal string amount (e.g. `"24.50"`), or `""` when empty. */
  value: string
  /** Called with an exact fixed-precision decimal string or `""` when cleared. */
  onValueChange: (value: string) => void
  /** ISO 4217 currency code driving symbol, suffix, and decimal precision. */
  currency?: string
}

/** Locale-formatted currency input outputting exact fixed-precision decimal strings for backend APIs. */
export function MoneyInput({ value, onValueChange, currency = DEFAULT_CURRENCY, ...props }: MoneyInputProps) {
  const { language } = useLanguage()
  const precision = precisionFor(currency)

  return (
    <CurrencyField
      {...props}
      currency={currency}
      locale={LANGUAGES[language].locale}
      precision={precision}
      min={0}
      allowNegative={false}
      value={parseAmountString(value)}
      onValueChange={(next) => onValueChange(next === null ? "" : next.toFixed(precision))}
    />
  )
}
