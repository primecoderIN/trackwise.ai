// A shared component: the top heading row of every signed-in page (title, one-line description, and optional main
// actions on the right). On mobile (< 768px), TopBar already shows the active page title, so PageHeader keeps the
// h1 accessible for screen readers (`sr-only md:not-sr-only`) while presenting compact mobile controls.

import type { ReactNode } from "react"

import { cn } from "@/shared/lib/utils"

/** How `PageHeader` renders below `md` (< 768px), where `TopBar` already displays the visible page title. */
export type MobileHeaderMode = "actions-only" | "inline-description" | "sr-only"

interface PageHeaderProps {
  /** The page's visible heading (h1 on desktop; screen-reader h1 on mobile). */
  title: string
  /** A one-line explanation beneath the heading. */
  description?: string
  /** The page's primary controls (e.g. an Add button or a month selector), aligned to the right. */
  actions?: ReactNode
  /** Mobile (< 768px) layout behavior; desktop (`md+`) always renders the full heading, description, and actions. */
  mobileMode?: MobileHeaderMode
}

/** The heading row at the top of a page: full header on `md+`, compact single-row or screen-reader-only on mobile. */
export function PageHeader({ title, description, actions, mobileMode = "actions-only" }: PageHeaderProps) {
  if (mobileMode === "sr-only") {
    return (
      <div
        className={cn(
          actions ? "max-md:contents" : "sr-only md:not-sr-only",
          "md:flex md:flex-row md:flex-wrap md:items-end md:justify-between md:gap-4",
        )}
      >
        <div className="sr-only min-w-0 space-y-1 md:not-sr-only">
          <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-[1.65rem]">{title}</h1>
          {description && <p className="text-sm text-muted-foreground">{description}</p>}
        </div>
        {actions && <div className="max-md:contents md:flex md:flex-wrap md:items-center md:gap-2">{actions}</div>}
      </div>
    )
  }

  return (
    <div
      className={cn(
        "flex items-center justify-between gap-2 md:flex-row md:flex-wrap md:items-end md:gap-4",
        mobileMode === "actions-only" && !actions && "sr-only md:not-sr-only",
      )}
    >
      <div className={cn("min-w-0 md:space-y-1", mobileMode === "actions-only" && "sr-only md:not-sr-only")}>
        <h1 className="sr-only text-xl font-semibold tracking-tight text-foreground sm:text-[1.65rem] md:not-sr-only">
          {title}
        </h1>
        {description && (
          <p
            className={cn(
              "text-muted-foreground md:text-sm",
              mobileMode === "inline-description" ? "truncate text-xs" : "hidden md:block",
            )}
          >
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div
          className={cn(
            "flex flex-wrap items-center gap-2",
            mobileMode === "actions-only" ? "w-full md:w-auto" : "shrink-0",
          )}
        >
          {actions}
        </div>
      )}
    </div>
  )
}
