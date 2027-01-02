// A component of the expenses feature: compact mobile-only (< 768px) search + filter pill bar and quick date chips,
// opening MobileFilterDrawer for Category and custom date range filters. Used by expenses-page.tsx.

import { Button, ChipGroup, SearchInput, type ChipGroupItem } from "@primecoderin/fast-ui-react"
import { SlidersHorizontal, X } from "lucide-react"
import { useTranslations } from "next-intl"
import { useMemo, useState } from "react"

import type { ExpenseFilters } from "../../api"
import {
  activeDatePresetOf,
  countDrawerFilters,
  DATE_PRESETS,
  datePresetRange,
  isDatePreset,
} from "../../filter-params"
import { MobileFilterDrawer } from "./mobile-filter-drawer"

const MAX_SEARCH_LENGTH = 100

interface MobileFiltersBarProps {
  /** Active expense filters from URL / page state. */
  filters: ExpenseFilters
  /** Replaces the active filter state. */
  onChange: (filters: ExpenseFilters) => void
}

/** Compact mobile search row + horizontal quick-date chips + slide-over Category & Date drawer (`md:hidden`). */
export function MobileFiltersBar({ filters, onChange }: MobileFiltersBarProps) {
  const t = useTranslations("expenses")
  const [sheetOpen, setSheetOpen] = useState(false)
  const set = (changes: Partial<ExpenseFilters>) => onChange({ ...filters, ...changes })
  const hasFilters = Object.values(filters).some((value) => value !== undefined && value !== "")
  const drawerFilterCount = countDrawerFilters(filters)
  const activePreset = activeDatePresetOf(filters)

  const presetItems = useMemo<ChipGroupItem[]>(
    () => DATE_PRESETS.map(({ key, labelKey }) => ({ value: key, label: t(`filters.${labelKey}`) })),
    [t],
  )

  function handlePresetChange(selected: string[]) {
    const chosen = selected[0]
    if (!chosen || !isDatePreset(chosen)) {
      set({ start_date: undefined, end_date: undefined })
      return
    }
    const { start, end } = datePresetRange(chosen)
    set({ start_date: start, end_date: end })
  }

  const filterAriaLabel =
    drawerFilterCount > 0 ? t("filters.openSheetActive", { count: drawerFilterCount }) : t("filters.openSheet")

  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-border/80 bg-card p-2.5 shadow-2xs md:hidden">
      <div className="flex items-center gap-2">
        <SearchInput
          value={filters.search ?? ""}
          onValueChange={(next) => set({ search: next.slice(0, MAX_SEARCH_LENGTH) || undefined })}
          aria-label={t("filters.search")}
          clearLabel={t("filters.clearSearch")}
          placeholder={t("filters.searchPlaceholder")}
          size="medium"
          className="min-w-0 flex-1"
        />

        <Button
          type="button"
          variant={drawerFilterCount > 0 ? "primary" : "secondary"}
          icon={<SlidersHorizontal />}
          aria-label={filterAriaLabel}
          onClick={() => setSheetOpen(true)}
          className="shrink-0"
        >
          <span>{t("filters.openSheet")}</span>
          {drawerFilterCount > 0 && (
            <span className="inline-flex size-5 items-center justify-center rounded-full bg-surface/90 text-xs font-bold text-fg tabular-nums">
              {drawerFilterCount}
            </span>
          )}
        </Button>
      </div>

      <div className="flex items-center justify-between gap-2 overflow-x-auto">
        <ChipGroup
          items={presetItems}
          value={activePreset ? [activePreset] : []}
          onValueChange={handlePresetChange}
          size="small"
          showCheck={false}
          aria-label={t("filters.presetsLabel")}
          className="flex-nowrap"
        />

        {hasFilters && (
          <Button type="button" variant="subtle" size="small" onClick={() => onChange({})} className="shrink-0">
            <X className="size-3.5" aria-hidden="true" /> {t("filters.clear")}
          </Button>
        )}
      </div>

      <MobileFilterDrawer
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        filters={filters}
        hasFilters={hasFilters}
        onChange={onChange}
      />
    </div>
  )
}
