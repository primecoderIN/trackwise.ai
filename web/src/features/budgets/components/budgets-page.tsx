// A component of the budgets feature: the Budgets page, the feature's main export (its route file,
// app/(client)/(app)/budgets/page.tsx, draws it through the lazy BudgetsPage in index.ts). Uses the shared MonthPicker.

import { Card } from "@primecoderin/fast-ui-react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useTranslations } from "next-intl"
import { useState } from "react"

import { useSignedInUser } from "@/features/auth"
import { DEFAULT_CURRENCY } from "@/shared/api/contracts.gen"
import { CardContent, CardHeader } from "@/shared/components/card-parts"
import { MonthPicker } from "@/shared/components/month-picker"
import { PageHeader } from "@/shared/components/page-header"
import { RefreshNotice } from "@/shared/components/refresh-notice"
import { SectionError } from "@/shared/components/section-error"
import { SkeletonBar } from "@/shared/components/skeleton-bar"
import { currentMonth } from "@/shared/lib/format"
import { useMessageOf } from "@/shared/lib/use-message-of"

import { useBudgetStatus } from "../queries"
import { CategoryBudgets } from "./category-budgets"
import { OverallCard } from "./overall-card"

/**
 * The Budgets page. Until the status has loaded it shows a skeleton, or an error card with Try again; once loaded, a
 * failed reload keeps the figures on screen with a "couldn't refresh" notice.
 */
export function BudgetsPage() {
  const t = useTranslations("budgets")
  const messageOf = useMessageOf()
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const addParam = searchParams.get("add")
  const [overallOpen, setOverallOpen] = useState(() => addParam === "overall")
  const [lastAddParam, setLastAddParam] = useState(addParam)
  if (addParam !== lastAddParam) {
    setLastAddParam(addParam)
    if (addParam === "overall") setOverallOpen(true)
  }
  const [month, setMonth] = useState(currentMonth)
  const status = useBudgetStatus(month)
  const displayCurrency = useSignedInUser().data?.display_currency ?? DEFAULT_CURRENCY
  const retry = () => void status.refetch()

  function handleOverallOpenChange(next: boolean) {
    setOverallOpen(next)
    if (!next && searchParams.get("add") === "overall") {
      setLastAddParam(null)
      router.replace(pathname, { scroll: false })
    }
  }

  return (
    <div className="flex flex-col gap-3.5 md:gap-6">
      <PageHeader
        title={t("page.title")}
        description={t("page.description", { currency: status.data?.currency ?? displayCurrency })}
        mobileMode="inline-description"
        actions={<MonthPicker month={month} onChange={setMonth} />}
      />
      {status.data ? (
        <>
          {status.isError && (
            <RefreshNotice message={messageOf(status.error)} onRetry={retry} retrying={status.isFetching} />
          )}
          <OverallCard status={status.data} dialogOpen={overallOpen} onDialogOpenChange={handleOverallOpenChange} />
          <CategoryBudgets status={status.data} />
        </>
      ) : status.isError ? (
        <SectionError
          title={t("page.loadFailed")}
          message={messageOf(status.error)}
          onRetry={retry}
          retrying={status.isFetching}
        />
      ) : (
        <BudgetsSkeleton />
      )}
    </div>
  )
}

function BudgetsSkeleton() {
  return (
    <div className="grid gap-3.5 md:gap-6" aria-busy="true">
      <Card>
        <CardHeader className="gap-2">
          <div className="flex items-center justify-between gap-3">
            <SkeletonBar className="h-5 w-32" />
            <SkeletonBar className="h-8 w-24" />
          </div>
          <SkeletonBar className="h-3.5 w-48 max-w-full" />
        </CardHeader>
        <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <SkeletonBar className="size-16 shrink-0" />
          <div className="grid min-w-0 flex-1 gap-2.5">
            <SkeletonBar className="h-2.5 w-full" />
            <div className="flex items-center justify-between gap-3">
              <SkeletonBar className="h-3.5 w-40 max-w-full" />
              <SkeletonBar className="h-3.5 w-24" />
            </div>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="gap-2">
          <SkeletonBar className="h-5 w-28" />
          <SkeletonBar className="h-3.5 w-56 max-w-full" />
        </CardHeader>
        <CardContent className="divide-y divide-border/70">
          {[0, 1, 2, 3, 4].map((index) => (
            <div key={index} className="grid gap-2.5 py-3.5 first:pt-2 last:pb-2">
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <SkeletonBar className="size-8 shrink-0" />
                  <SkeletonBar className="h-4 w-28" />
                </div>
                <SkeletonBar className="h-7 w-20 shrink-0" />
              </div>
              <SkeletonBar className="h-2 w-full" />
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}
