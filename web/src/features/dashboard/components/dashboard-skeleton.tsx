// A component of the dashboard feature: the Dashboard's loading state. Used by the Dashboard page until all of its
// data has arrived. Matches real KPI, budget pace, chart, and recent-row geometry with crisp flat inline bars.

import { Card } from "@primecoderin/fast-ui-react"

import { CardContent, CardHeader } from "@/shared/components/card-parts"
import { SkeletonBar } from "@/shared/components/skeleton-bar"

/** Inline placeholder matching the Dashboard layout (3 KPIs, budget pace, 2 charts, 5 recent rows). */
export function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-3.5 md:gap-6" aria-busy="true">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Card key={i} className={i === 2 ? "sm:col-span-2 xl:col-span-1" : ""}>
            <CardHeader className="gap-2 pb-1">
              <SkeletonBar className="h-3.5 w-28" />
              <SkeletonBar className="h-8 w-36 max-w-full" />
            </CardHeader>
            <CardContent>
              <SkeletonBar className="h-3.5 w-44 max-w-full" />
            </CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardHeader className="gap-2 pb-1">
          <div className="flex items-center justify-between gap-2">
            <SkeletonBar className="h-5 w-28" />
            <SkeletonBar className="h-7 w-20" />
          </div>
          <SkeletonBar className="h-3.5 w-52 max-w-full" />
        </CardHeader>
        <CardContent className="grid min-h-14 content-center gap-2.5">
          <SkeletonBar className="h-2.5 w-full" />
          <div className="flex items-center justify-between gap-3">
            <SkeletonBar className="h-3.5 w-36 max-w-full" />
            <SkeletonBar className="h-3.5 w-24" />
          </div>
        </CardContent>
      </Card>
      <div className="grid gap-5 xl:grid-cols-2">
        {[0, 1].map((i) => (
          <Card key={i}>
            <CardHeader className="gap-2">
              <SkeletonBar className="h-5 w-36" />
              <SkeletonBar className="h-3.5 w-28" />
            </CardHeader>
            <CardContent className="flex h-64 items-end gap-3 pt-4">
              {[42, 74, 56, 88, 63, 48].map((pct, barIdx) => (
                <div key={barIdx} className="flex flex-1 flex-col items-center gap-2">
                  <SkeletonBar className="w-full" />
                  <span
                    aria-hidden="true"
                    className="block w-full animate-pulse rounded-[2px] bg-muted"
                    style={{ height: `${pct}%` }}
                  />
                  <SkeletonBar className="h-3 w-8 max-w-full" />
                </div>
              ))}
            </CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardHeader>
          <SkeletonBar className="h-5 w-40" />
        </CardHeader>
        <CardContent className="divide-y divide-border/70">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <SkeletonBar className="size-8 shrink-0" />
                <div className="grid min-w-0 flex-1 gap-1.5">
                  <SkeletonBar className="h-4 w-36 max-w-full" />
                  <SkeletonBar className="h-3 w-24 max-w-full" />
                </div>
              </div>
              <SkeletonBar className="h-4 w-16 shrink-0" />
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}
