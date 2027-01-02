// The Reports page (/reports): pick any month with MonthPicker, inspect KPI cards with semantic MoM deltas,
// review colour-coded category and payment breakdowns, and export CSV in one click (or Markdown via SplitButton).

import { Card, MenuItem, SkeletonItem, SplitButton } from "@primecoderin/fast-ui-react"
import { Download, FileBarChart, FileSpreadsheet, FileText } from "lucide-react"
import { useTranslations } from "next-intl"
import { useState } from "react"

import { DEFAULT_CURRENCY, REPORT_FORMATS } from "@/shared/api/contracts.gen"
import { CardContent } from "@/shared/components/card-parts"
import { EmptyState } from "@/shared/components/empty-state"
import { MonthPicker } from "@/shared/components/month-picker"
import { PageHeader } from "@/shared/components/page-header"
import { RefreshNotice } from "@/shared/components/refresh-notice"
import { SectionError } from "@/shared/components/section-error"
import { ROUTES } from "@/shared/config/routes"
import { currentMonth } from "@/shared/lib/format"
import { saveFile } from "@/shared/lib/save-file"
import { toast } from "@/shared/lib/toast"
import { useFormatters } from "@/shared/lib/use-formatters"
import { useMessageOf } from "@/shared/lib/use-message-of"

import { fetchMonthlyReportFile, type ReportFormat } from "../api"
import { useMonthlyReport } from "../queries"
import { ReportBreakdowns, ReportStatCards } from "./report-sections"

const PRIMARY_EXPORT_FORMAT: ReportFormat = "csv"

/** The Reports page: monthly summary, comparison with last month, visual breakdowns, and SplitButton file exports. */
export function ReportsPage() {
  const t = useTranslations("reports")
  const messageOf = useMessageOf()
  const { formatMonth } = useFormatters()
  const [month, setMonth] = useState(currentMonth)
  const [downloading, setDownloading] = useState<ReportFormat | null>(null)
  const report = useMonthlyReport(month)
  const retry = () => void report.refetch()

  async function handleDownload(format: ReportFormat) {
    if (downloading) return
    setDownloading(format)
    try {
      const file = await fetchMonthlyReportFile(month, format)
      saveFile(file.blob, file.name ?? `trackwise-${month}.${format}`)
    } catch (error) {
      toast.error(messageOf(error))
    } finally {
      setDownloading(null)
    }
  }

  const canExport = Boolean(report.data && report.data.expense_count > 0 && downloading === null)

  const actions = (
    <div className="flex w-full flex-wrap items-center justify-between gap-2 md:w-auto md:justify-end">
      <MonthPicker month={month} onChange={setMonth} />
      <SplitButton
        variant="secondary"
        size="small"
        icon={<Download />}
        label={downloading ? t("downloads.downloading") : t(`downloads.${PRIMARY_EXPORT_FORMAT}`)}
        menuLabel={t("downloads.moreFormats")}
        disabled={!canExport}
        isLoading={downloading !== null}
        className="[&>button:first-child]:min-w-36"
        onClick={() => void handleDownload(PRIMARY_EXPORT_FORMAT)}
      >
        {REPORT_FORMATS.map((format) => (
          <MenuItem
            key={format}
            icon={
              format === "csv" ? (
                <FileSpreadsheet className="text-positive" aria-hidden="true" />
              ) : (
                <FileText className="text-primary-text" aria-hidden="true" />
              )
            }
            onClick={() => void handleDownload(format)}
          >
            {t(`downloads.${format}`)}
          </MenuItem>
        ))}
      </SplitButton>
    </div>
  )

  return (
    <div className="flex flex-col gap-3.5 md:gap-6">
      <PageHeader
        title={t("page.title")}
        description={t("page.description", { currency: report.data?.currency ?? DEFAULT_CURRENCY })}
        actions={actions}
      />
      {report.data ? (
        <>
          {report.isError && (
            <RefreshNotice message={messageOf(report.error)} onRetry={retry} retrying={report.isFetching} />
          )}
          <ReportStatCards report={report.data} />
          {report.data.expense_count === 0 ? (
            <Card>
              <CardContent className="p-6">
                <EmptyState
                  icon={FileBarChart}
                  title={t("empty.title", { month: formatMonth(report.data.month) })}
                  message={t("empty.description")}
                  action={{ label: t("empty.addExpense"), to: `${ROUTES.expenses}?add=1`, primary: true }}
                />
              </CardContent>
            </Card>
          ) : (
            <ReportBreakdowns report={report.data} />
          )}
        </>
      ) : report.isError ? (
        <SectionError
          title={t("page.loadFailed")}
          message={messageOf(report.error)}
          onRetry={retry}
          retrying={report.isFetching}
        />
      ) : (
        <div className="grid gap-5">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <SkeletonItem className="h-32 rounded-2xl" />
            <SkeletonItem className="h-32 rounded-2xl" />
            <SkeletonItem className="h-32 rounded-2xl sm:col-span-2 xl:col-span-1" />
          </div>
          <SkeletonItem className="h-72 rounded-2xl" />
        </div>
      )}
    </div>
  )
}
