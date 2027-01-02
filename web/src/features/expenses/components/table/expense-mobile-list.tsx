// A part of the expenses feature's table: responsive card-list layout shown below `lg` breakpoints. Delegates each
// item to `ExpenseCardRow` (tap-to-edit rows on phones < 768px; selectable cards on tablets `md` to `lg`).
// Used by expenses-table.tsx.

import { useTranslations } from "next-intl"

import { categoryVisual, useCategoryLookup, useCategoryName } from "@/features/categories"
import { SkeletonBar } from "@/shared/components/skeleton-bar"
import { useLanguage } from "@/shared/i18n"
import { useFormatters } from "@/shared/lib/use-formatters"

import type { Expense } from "../../api"
import { paymentMethodLabel } from "../../payment-methods"
import { ExpenseCardRow } from "./expense-card-row"

interface ExpenseMobileListProps {
  expenses: Expense[]
  loading: boolean
  deleting: boolean
  searchQuery?: string
  selectedIds: Record<string, boolean>
  onToggleSelect: (id: string, checked: boolean) => void
  onEdit: (id: number) => void
  onDelete: (expenses: Expense[]) => void
}

/** Stacked expense cards below `lg`: tap-to-edit rows on phones (< 768px) and selectable cards on tablets (`md`). */
export function ExpenseMobileList({
  expenses,
  loading,
  deleting,
  searchQuery = "",
  selectedIds,
  onToggleSelect,
  onEdit,
  onDelete,
}: ExpenseMobileListProps) {
  const t = useTranslations("expenses")
  const { language } = useLanguage()
  const { formatDate } = useFormatters()
  const categoryName = useCategoryName()
  const categoryOf = useCategoryLookup()

  if (loading) {
    return (
      <ul className="grid gap-2.5 lg:hidden" aria-busy="true">
        {[0, 1, 2, 3, 4].map((index) => (
          <li key={index} className="rounded-2xl border border-border/80 bg-card p-3.5 shadow-2xs">
            <div className="flex items-center gap-3 md:hidden">
              <SkeletonBar className="size-10 shrink-0" />
              <div className="grid min-w-0 flex-1 gap-1.5">
                <SkeletonBar className="h-4 w-32 max-w-full" />
                <SkeletonBar className="h-3 w-24 max-w-full" />
              </div>
              <div className="grid shrink-0 justify-items-end gap-1.5">
                <SkeletonBar className="h-4 w-16" />
                <SkeletonBar className="h-5 w-12" />
              </div>
            </div>
            <div className="hidden items-start gap-2.5 md:flex">
              <SkeletonBar className="mt-1 size-4 shrink-0" />
              <SkeletonBar className="size-9 shrink-0" />
              <div className="grid min-w-0 flex-1 gap-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="grid min-w-0 flex-1 gap-1.5">
                    <SkeletonBar className="h-4 w-40 max-w-full" />
                    <SkeletonBar className="h-3 w-28 max-w-full" />
                  </div>
                  <SkeletonBar className="h-4 w-20 shrink-0" />
                </div>
                <div className="flex items-center justify-between border-t border-border/60 pt-2">
                  <SkeletonBar className="h-5 w-16" />
                  <div className="flex gap-1.5">
                    <SkeletonBar className="size-7" />
                    <SkeletonBar className="size-7" />
                  </div>
                </div>
              </div>
            </div>
          </li>
        ))}
      </ul>
    )
  }

  if (expenses.length === 0) {
    return (
      <div className="rounded-2xl border bg-card p-8 text-center text-sm text-muted-foreground lg:hidden">
        {t("table.noMatches")}
      </div>
    )
  }

  return (
    <ul className="grid gap-2.5 lg:hidden">
      {expenses.map((expense) => {
        const key = String(expense.id)
        const visual = categoryVisual(categoryOf(expense.category_id)?.icon)
        return (
          <ExpenseCardRow
            key={expense.id}
            expense={expense}
            checked={Boolean(selectedIds[key])}
            deleting={deleting}
            Icon={visual.icon}
            tileClass={visual.tileClass}
            subtitle={`${categoryName(expense.category_id)} · ${formatDate(expense.spent_on)}`}
            method={paymentMethodLabel(expense.payment_method, language)}
            searchQuery={searchQuery}
            selectLabel={t("table.selectRow", { id: expense.id })}
            editLabel={t("table.editRow", { id: expense.id })}
            deleteLabel={t("table.deleteRow", { id: expense.id })}
            onToggleSelect={(value) => onToggleSelect(key, value)}
            onEdit={() => onEdit(expense.id)}
            onDelete={() => onDelete([expense])}
          />
        )
      })}
    </ul>
  )
}
