"use client"

// Reusable month stepper joined with ButtonGroup + a jump-to-any-month 12-month grid popover (@primecoderin/fast-ui-react
// MonthPicker) and a quick "This month" jump button. Part of shared/components; used by Dashboard, Budgets, Categories,
// and Reports.

import { Button, ButtonGroup, MonthPicker as FastMonthPicker, Popover } from "@primecoderin/fast-ui-react"
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react"
import { useTranslations } from "next-intl"
import { useMemo } from "react"

import { useLanguage } from "@/shared/i18n"
import { currentMonth, MAX_MONTH, MIN_MONTH, shiftMonth } from "@/shared/lib/format"
import { useFormatters } from "@/shared/lib/use-formatters"

/** Props for the shared month stepper & month-grid picker control. */
export interface MonthPickerProps {
  /** Active month in "YYYY-MM" format. */
  month: string
  /** Called with the newly chosen "YYYY-MM" month. */
  onChange: (nextMonth: string) => void
  /** Latest month selectable (defaults to MAX_MONTH). */
  maxMonth?: string
}

/** Segmented month navigator with previous/next stepping, jump-to-any-month grid popover, and reset-to-current button. */
export function MonthPicker({ month, onChange, maxMonth = MAX_MONTH }: MonthPickerProps) {
  const t = useTranslations("common")
  const { datePickerLocale } = useLanguage()
  const { formatMonth } = useFormatters()
  const nowMonth = currentMonth()
  const isCurrent = month === nowMonth

  const pickerLabels = useMemo(
    () => ({
      previousYear: t("datePicker.previousYear"),
      nextYear: t("datePicker.nextYear"),
    }),
    [t],
  )

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <ButtonGroup aria-label={t("monthPicker.choose")}>
        <Button
          variant="secondary"
          size="small"
          icon={<ChevronLeft />}
          aria-label={t("monthPicker.previous")}
          onClick={() => onChange(shiftMonth(month, -1))}
          disabled={month <= MIN_MONTH}
        />
        <Popover
          align="center"
          aria-label={t("monthPicker.choose")}
          className="w-auto p-1"
          trigger={
            <Button
              variant="secondary"
              size="small"
              aria-label={t("monthPicker.choose")}
              className="w-40 justify-between gap-1.5 tabular-nums sm:w-44"
            >
              <CalendarDays className="size-3.5 shrink-0 text-fg-secondary" aria-hidden="true" />
              <span aria-live="polite" className="truncate font-medium">
                {formatMonth(month)}
              </span>
              <ChevronDown className="size-3.5 shrink-0 text-fg-secondary" aria-hidden="true" />
            </Button>
          }
        >
          <FastMonthPicker
            value={month}
            onValueChange={onChange}
            min={MIN_MONTH}
            max={maxMonth}
            locale={datePickerLocale}
            labels={pickerLabels}
            aria-label={t("monthPicker.choose")}
            className="border-0 bg-transparent p-1"
          />
        </Popover>
        <Button
          variant="secondary"
          size="small"
          icon={<ChevronRight />}
          aria-label={t("monthPicker.next")}
          onClick={() => onChange(shiftMonth(month, 1))}
          disabled={month >= maxMonth}
        />
      </ButtonGroup>
      {/* Always mounted (hidden on the current month) so the stepper never moves under the pointer. */}
      <Button
        variant="secondary"
        size="small"
        disabled={isCurrent}
        aria-hidden={isCurrent}
        tabIndex={isCurrent ? -1 : undefined}
        className={isCurrent ? "invisible" : undefined}
        onClick={() => onChange(nowMonth)}
      >
        {t("monthPicker.current")}
      </Button>
    </div>
  )
}
