// A component of the budgets feature: accessible determinate ProgressBar showing how much of a budget is used,
// coloured with semantic ProgressTone tokens, plus an optional elapsed-month pace marker. Public (index.ts).

import { ProgressBar } from "@primecoderin/fast-ui-react"

import { BUDGETS } from "@/shared/api/contracts.gen"
import { cn } from "@/shared/lib/utils"

import type { BudgetState } from "../api"
import { budgetProgressTone, clampedBudgetPercent } from "../budget-progress"

interface BudgetMeterProps {
  /** The share of the limit used, in percent ("84.0"); above 100 when over. The bar stops at full. */
  usedPercent: string
  state: BudgetState
  /** What screen readers announce, e.g. "Food: 84% of the limit used". */
  label: string
  /** How much of the month has gone by, in percent: drawn as a crisp tick mark on the bar. */
  elapsedPercent?: string
  /** The mark's tooltip ("Today: 67% of the month"). */
  elapsedLabel?: string
  className?: string
}

/** Determinate budget meter backed by fast-ui ProgressBar with an optional elapsed-month pace tick overlay. */
export function BudgetMeter({ usedPercent, state, label, elapsedPercent, elapsedLabel, className }: BudgetMeterProps) {
  const width = clampedBudgetPercent(usedPercent)
  return (
    <div className={cn("relative w-full", className)}>
      <ProgressBar
        label={label}
        value={Math.round(width)}
        max={BUDGETS.fullPercent}
        valueText={label}
        tone={budgetProgressTone(state)}
        size="large"
      />
      {elapsedPercent !== undefined && (
        <div
          aria-hidden
          title={elapsedLabel}
          className="pointer-events-none absolute -top-1 h-4.5 w-0.5 rounded-full bg-foreground/75 ring-2 ring-card"
          style={{ left: `${clampedBudgetPercent(elapsedPercent)}%` }}
        />
      )}
    </div>
  )
}
