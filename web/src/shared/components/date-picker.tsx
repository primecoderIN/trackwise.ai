"use client"

// Keyboard-editable date input storing ISO "YYYY-MM-DD" strings, with spinbutton segments, paste support, and an
// inline calendar popup matching the active next-intl locale and theme. Used by Expenses forms, Filters, and Splits.

import { DateInput, type DateInputLabels } from "@primecoderin/fast-ui-react"
import { useTranslations } from "next-intl"
import { useMemo } from "react"

import { useLanguage } from "@/shared/i18n"

/** Props for the locale-aware keyboard-editable date picker. */
export interface DatePickerProps {
  id?: string
  /** Current ISO date ("YYYY-MM-DD") or empty string. */
  value: string
  /** Called with an ISO date string, or "" when cleared/incomplete. */
  onChange: (value: string) => void
  placeholder?: string
  ariaLabel?: string
  minDate?: string
  maxDate?: string
  clearable?: boolean
  disabled?: boolean
  className?: string
}

/** Accessible single-date input backed by @primecoderin/fast-ui-react's DateInput (direct typing + calendar popup). */
export function DatePicker({
  id,
  value,
  onChange,
  placeholder,
  ariaLabel,
  minDate,
  maxDate,
  clearable = false,
  disabled = false,
  className,
}: DatePickerProps) {
  const t = useTranslations("common")
  const { language, datePickerLocale } = useLanguage()

  const labels = useMemo<DateInputLabels>(
    () => ({
      day: t("datePicker.day"),
      month: t("datePicker.month"),
      year: t("datePicker.year"),
      dayPlaceholder: t("datePicker.dayPlaceholder"),
      monthPlaceholder: t("datePicker.monthPlaceholder"),
      yearPlaceholder: t("datePicker.yearPlaceholder"),
      empty: t("datePicker.empty"),
      openCalendar: t("datePicker.openCalendar"),
      chooseDate: placeholder ?? t("datePicker.chooseDate"),
      clear: t("datePicker.clear"),
      calendar: {
        previousMonth: t("datePicker.previousMonth"),
        nextMonth: t("datePicker.nextMonth"),
        previousYear: t("datePicker.previousYear"),
        nextYear: t("datePicker.nextYear"),
        chooseMonth: t("datePicker.chooseMonth"),
        backToCalendar: t("datePicker.backToCalendar"),
      },
    }),
    [placeholder, t],
  )

  return (
    <div className={className}>
      <DateInput
        id={id}
        value={value}
        onValueChange={onChange}
        order={language === "en" ? "mdy" : "dmy"}
        min={minDate}
        max={maxDate}
        showCalendar
        clearable={clearable}
        disabled={disabled}
        aria-label={ariaLabel ?? placeholder ?? t("datePicker.placeholder")}
        locale={datePickerLocale}
        labels={labels}
        size="small"
      />
    </div>
  )
}
