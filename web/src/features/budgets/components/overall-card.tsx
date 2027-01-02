// A component of the budgets feature: the overall budget card at the top of the Budgets page, pairing a semantic
// ProgressCircle utilization ring with the pace meter, figures, and limit editor dialog.

import { Card, ProgressCircle } from "@primecoderin/fast-ui-react"
import { useTranslations } from "next-intl"

import { BUDGETS } from "@/shared/api/contracts.gen"
import { CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/card-parts"
import { useFormatters } from "@/shared/lib/use-formatters"

import type { BudgetStatus } from "../api"
import { budgetProgressTone, clampedBudgetPercent } from "../budget-progress"
import { BudgetDialog } from "./budget-dialog"
import { BudgetFigures } from "./budget-figures"
import { BudgetStateBadge } from "./budget-state-badge"

/** The overall budget card: state badge, utilization ring, pace meter with legend, and limit dialog. */
export function OverallCard({
  status,
  dialogOpen,
  onDialogOpenChange,
}: {
  status: BudgetStatus
  dialogOpen?: boolean
  onDialogOpenChange?: (next: boolean) => void
}) {
  const t = useTranslations("budgets")
  const { formatMonth } = useFormatters()
  const { overall } = status
  const name = t("dialog.overallName")
  const elapsed =
    Number(status.month_elapsed_percent) > 0 && Number(status.month_elapsed_percent) < 100
      ? status.month_elapsed_percent
      : undefined
  const hasLimit = overall.limit != null && overall.used_percent != null && overall.state != null
  const displayPercent = hasLimit ? Math.round(Number(overall.used_percent)) : 0

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex min-h-7 flex-wrap items-center gap-2">
          <span>{t("overall.title")}</span>
          {overall.state && <BudgetStateBadge state={overall.state} />}
        </CardTitle>
        <CardDescription>{t("overall.description", { month: formatMonth(status.month) })}</CardDescription>
        <CardAction>
          <BudgetDialog
            scope={null}
            name={name}
            currency={status.currency}
            currentLimit={overall.limit ?? null}
            open={dialogOpen}
            onOpenChange={onDialogOpenChange}
          />
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center">
        {hasLimit && overall.used_percent != null && overall.state != null && (
          <ProgressCircle
            label={t("line.meter", { name, percent: overall.used_percent })}
            value={Math.round(clampedBudgetPercent(overall.used_percent))}
            max={BUDGETS.fullPercent}
            valueText={t("line.meter", { name, percent: overall.used_percent })}
            tone={budgetProgressTone(overall.state)}
            size="medium"
            className="shrink-0 self-start sm:self-center"
          >
            <span className="text-xs font-semibold tabular-nums">{displayPercent}%</span>
          </ProgressCircle>
        )}
        <div className="min-w-0 flex-1 space-y-2">
          <BudgetFigures
            line={overall}
            currency={status.currency}
            name={name}
            elapsedPercent={elapsed}
            showElapsedLegend
          />
          {overall.limit == null && <p className="text-sm text-muted-foreground">{t("overall.noLimit")}</p>}
        </div>
      </CardContent>
    </Card>
  )
}
