// A component of the expenses feature: slide-over mobile filter drawer (< 768px) holding Category and From/To
// DatePicker controls with a safe-area-padded Reset / Show results footer. Used by mobile-filters-bar.tsx.

import { Button, Drawer } from "@primecoderin/fast-ui-react"
import { useTranslations } from "next-intl"

import { ANY_CATEGORY, CategorySelect } from "@/features/categories"
import { DatePicker } from "@/shared/components/date-picker"
import { LabeledField } from "@/shared/components/labeled-field"

import type { ExpenseFilters } from "../../api"

interface MobileFilterDrawerProps {
  /** Whether the slide-over filter drawer is open. */
  open: boolean
  /** Controlled open-state callback. */
  onOpenChange: (next: boolean) => void
  /** Current active filter state. */
  filters: ExpenseFilters
  /** Whether any filter has a non-empty value. */
  hasFilters: boolean
  /** Updates the full filter set. */
  onChange: (filters: ExpenseFilters) => void
}

/** Mobile filter drawer presenting Category and From/To date filters without crowding the expenses list. */
export function MobileFilterDrawer({ open, onOpenChange, filters, hasFilters, onChange }: MobileFilterDrawerProps) {
  const t = useTranslations("expenses")
  const set = (changes: Partial<ExpenseFilters>) => onChange({ ...filters, ...changes })

  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      side="end"
      title={t("filters.sheetTitle")}
      className="w-full sm:w-[min(24rem,92vw)]"
      footer={
        <div className="safe-area-bottom flex w-full items-center justify-between gap-2">
          <Button type="button" variant="secondary" disabled={!hasFilters} onClick={() => onChange({})}>
            {t("filters.clear")}
          </Button>
          <Button type="button" variant="primary" onClick={() => onOpenChange(false)}>
            {t("filters.done")}
          </Button>
        </div>
      }
    >
      <div className="grid gap-4">
        <CategorySelect
          label={t("fields.category")}
          anyLabel={t("filters.allCategories")}
          value={filters.category_id ? String(filters.category_id) : ANY_CATEGORY}
          onChange={(value) => set({ category_id: value === ANY_CATEGORY ? undefined : Number(value) })}
        />

        <LabeledField id="mobile-filter-from" label={t("filters.from")}>
          <DatePicker
            id="mobile-filter-from"
            value={filters.start_date ?? ""}
            maxDate={filters.end_date ?? undefined}
            clearable
            ariaLabel={t("filters.from")}
            onChange={(next) => {
              const nextStart = next || undefined
              const end = filters.end_date && nextStart && nextStart > filters.end_date ? undefined : filters.end_date
              set({ start_date: nextStart, end_date: end })
            }}
          />
        </LabeledField>

        <LabeledField id="mobile-filter-to" label={t("filters.to")}>
          <DatePicker
            id="mobile-filter-to"
            value={filters.end_date ?? ""}
            minDate={filters.start_date ?? undefined}
            clearable
            ariaLabel={t("filters.to")}
            onChange={(next) => {
              const nextEnd = next || undefined
              const start =
                filters.start_date && nextEnd && nextEnd < filters.start_date ? undefined : filters.start_date
              set({ start_date: start, end_date: nextEnd })
            }}
          />
        </LabeledField>
      </div>
    </Drawer>
  )
}
