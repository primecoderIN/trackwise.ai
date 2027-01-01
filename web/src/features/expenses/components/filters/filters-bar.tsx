// A component of the expenses feature: the upgraded filter bar card above the table (search with inline clear,
// category dropdown with icons, keyboard-editable DateInput pickers, ChipGroup quick date presets, and Clear filters).

import { Button, ChipGroup, TextField, type ChipGroupItem } from "@primecoderin/fast-ui-react"
import { Search, X } from "lucide-react"
import { useTranslations } from "next-intl"
import { useMemo } from "react"

import { ANY_CATEGORY, CategorySelect } from "@/features/categories"
import { DatePicker } from "@/shared/components/date-picker"
import { LabeledField } from "@/shared/components/labeled-field"

import type { ExpenseFilters } from "../../api"
import { datePresetRange, type DatePreset } from "../../filter-params"

const PRESETS: readonly { key: DatePreset; labelKey: "presetThisMonth" | "presetLastMonth" | "presetLast30Days" }[] = [
  { key: "thisMonth", labelKey: "presetThisMonth" },
  { key: "lastMonth", labelKey: "presetLastMonth" },
  { key: "last30Days", labelKey: "presetLast30Days" },
]

function isDatePreset(value: string): value is DatePreset {
  return PRESETS.some((preset) => preset.key === value)
}

interface FiltersBarProps {
  /** The filters as they are now (the page's state). */
  filters: ExpenseFilters
  /** Called with the whole new set of filters after any change. */
  onChange: (filters: ExpenseFilters) => void
}

/**
 * Cohesive filter card: search box with inline clear, category selector, keyboard-editable From/To DateInput pickers,
 * and ChipGroup quick date range presets. Emptied values are removed (`undefined`), never sent as "".
 */
export function FiltersBar({ filters, onChange }: FiltersBarProps) {
  const t = useTranslations("expenses")
  const set = (changes: Partial<ExpenseFilters>) => onChange({ ...filters, ...changes })
  const hasFilters = Object.values(filters).some((value) => value !== undefined && value !== "")

  const presetItems = useMemo<ChipGroupItem[]>(
    () => PRESETS.map(({ key, labelKey }) => ({ value: key, label: t(`filters.${labelKey}`) })),
    [t],
  )

  const activePreset = PRESETS.find(({ key }) => {
    const range = datePresetRange(key)
    return filters.start_date === range.start && filters.end_date === range.end
  })?.key

  function handlePresetChange(selected: string[]) {
    const chosen = selected[0]
    if (!chosen || !isDatePreset(chosen)) {
      set({ start_date: undefined, end_date: undefined })
      return
    }
    const { start, end } = datePresetRange(chosen)
    set({ start_date: start, end_date: end })
  }

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border/80 bg-card p-4 shadow-xs">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(13rem,1.4fr)_minmax(10rem,1fr)_minmax(9.5rem,1fr)_minmax(9.5rem,1fr)]">
        <TextField
          label={t("filters.search")}
          maxLength={100}
          placeholder={t("filters.searchPlaceholder")}
          value={filters.search ?? ""}
          onValueChange={(value) => set({ search: value || undefined })}
          contentBefore={<Search className="size-4 text-fg-secondary" aria-hidden="true" />}
          contentAfter={
            filters.search ? (
              <button
                type="button"
                aria-label={t("filters.clearSearch")}
                onClick={() => set({ search: undefined })}
                className="rounded p-1 text-fg-secondary hover:bg-subtle hover:text-fg"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            ) : undefined
          }
          size="small"
        />

        <CategorySelect
          label={t("fields.category")}
          anyLabel={t("filters.allCategories")}
          value={filters.category_id ? String(filters.category_id) : ANY_CATEGORY}
          onChange={(value) => set({ category_id: value === ANY_CATEGORY ? undefined : Number(value) })}
        />

        <LabeledField id="filter-from" label={t("filters.from")}>
          <DatePicker
            id="filter-from"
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

        <LabeledField id="filter-to" label={t("filters.to")}>
          <DatePicker
            id="filter-to"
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

      <div className="flex min-h-7.5 flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2.5">
        <ChipGroup
          items={presetItems}
          value={activePreset ? [activePreset] : []}
          onValueChange={handlePresetChange}
          size="small"
          showCheck={false}
          aria-label={t("filters.presetsLabel")}
        />

        {/* Always mounted (hidden while nothing is filtered) so toggling a filter never changes the bar's height. */}
        <Button
          type="button"
          variant="subtle"
          size="small"
          disabled={!hasFilters}
          aria-hidden={!hasFilters}
          tabIndex={hasFilters ? undefined : -1}
          className={hasFilters ? undefined : "invisible"}
          onClick={() => onChange({})}
        >
          <X className="size-3.5" aria-hidden="true" /> {t("filters.clear")}
        </Button>
      </div>
    </div>
  )
}
