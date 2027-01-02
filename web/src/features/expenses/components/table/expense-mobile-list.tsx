// A part of the expenses feature's table: responsive card-list layout shown below `lg` breakpoints. Delegates each
// item to `ExpenseCardRow` (tap-to-edit rows on phones < 768px; selectable cards on tablets `md` to `lg`).
// Used by expenses-table.tsx.

import { SkeletonItem } from "@primecoderin/fast-ui-react"
import { useTranslations } from "next-intl"

import { categoryVisual, useCategoryLookup, useCategoryName } from "@/features/categories"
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
      <div className="grid gap-2.5 lg:hidden">
        {[0, 1, 2, 3, 4].map((index) => (
          <SkeletonItem key={index} className="h-20 w-full rounded-2xl md:h-24" />
        ))}
      </div>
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
