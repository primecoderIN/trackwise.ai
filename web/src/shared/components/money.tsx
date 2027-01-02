"use client"

// A shared component: an expense's amount in its own currency and, when that isn't `baseCurrency`, the converted
// display-currency amount stored beside it (D204, D235). Part of shared/. Used by Expenses and Dashboard.

import { useTranslations } from "next-intl"

import { DEFAULT_CURRENCY } from "@/shared/api/contracts.gen"
import { useFormatters } from "@/shared/lib/use-formatters"
import { SensitiveAmount } from "@/shared/privacy"

interface ExpenseMoneyProps {
  /** The amount in its own currency (a decimal string from the API). */
  amount: string
  currency: string
  /** The same amount in `baseCurrency`; null for an expense in another currency that hasn't been converted. */
  baseAmount: string | null
  /** The owner's display currency code that `baseAmount` is stored in. */
  baseCurrency?: string
  /** The rate it was converted at, and that rate's day (ISO date). */
  rate: string | null
  rateDate: string | null
}

/**
 * Shows the expense's amount in its own currency, with "≈ <base amount>" under it for another currency;
 * its title says the rate and the day. An amount already in `baseCurrency`, or one not converted yet, is shown alone.
 */
export function ExpenseMoney({
  amount,
  currency,
  baseAmount,
  baseCurrency = DEFAULT_CURRENCY,
  rate,
  rateDate,
}: ExpenseMoneyProps) {
  const t = useTranslations("common")
  const { formatDate, formatMoney, formatRate } = useFormatters()
  const own = formatMoney(amount, currency)
  if (currency === baseCurrency || baseAmount === null || rate === null || rateDate === null) {
    return (
      <SensitiveAmount>
        <span>{own}</span>
      </SensitiveAmount>
    )
  }
  const inBase = formatMoney(baseAmount, baseCurrency)
  const label = t("money.inBaseLabel", {
    amount: inBase,
    currency: baseCurrency,
    rate: formatRate(rate),
    date: formatDate(rateDate),
  })
  return (
    <SensitiveAmount>
      <span className="inline-flex flex-col items-end leading-tight" title={label} aria-label={`${own} (${label})`}>
        <span>{own}</span>
        <span className="text-xs text-muted-foreground">{t("money.inBase", { amount: inBase })}</span>
      </span>
    </SensitiveAmount>
  )
}
