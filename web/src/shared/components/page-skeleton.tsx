"use client"

// Generic page-level skeleton shown inside AppLayout's Suspense boundary while a lazy page chunk loads.
// Mirrors the header + KPI cards + content panel geometry with flat inline bars to prevent layout shifts.

import { Card } from "@primecoderin/fast-ui-react"

import { CardContent, CardHeader } from "@/shared/components/card-parts"
import { SkeletonBar } from "@/shared/components/skeleton-bar"

/** Calm inline loading placeholder matching the standard header + cards rhythm of signed-in pages. */
export function PageSkeleton() {
  return (
    <div className="flex flex-col gap-3.5 md:gap-6" aria-busy="true">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="grid min-w-0 flex-1 gap-2">
          <SkeletonBar className="h-7 w-40 max-w-full" />
          <SkeletonBar className="h-4 w-full max-w-72" />
        </div>
        <SkeletonBar className="h-9 w-32" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((index) => (
          <Card key={index} className={index === 2 ? "sm:col-span-2 xl:col-span-1" : ""}>
            <CardHeader className="gap-2 pb-1">
              <SkeletonBar className="h-3.5 w-24" />
              <SkeletonBar className="h-7 w-32 max-w-full" />
            </CardHeader>
            <CardContent>
              <SkeletonBar className="h-3.5 w-40 max-w-full" />
            </CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardHeader className="gap-2">
          <SkeletonBar className="h-5 w-36" />
          <SkeletonBar className="h-3.5 w-52 max-w-full" />
        </CardHeader>
        <CardContent className="divide-y divide-border/70">
          {[0, 1, 2, 3].map((index) => (
            <div key={index} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <SkeletonBar className="size-8 shrink-0" />
                <div className="grid min-w-0 flex-1 gap-1.5">
                  <SkeletonBar className="h-4 w-40 max-w-full" />
                  <SkeletonBar className="h-3 w-28 max-w-full" />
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
