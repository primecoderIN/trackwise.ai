"use client"

// Mobile-only (< 768px) Quick-Add drawer opened from the center "+" button in MobileBottomNav. Lists every primary
// creation workflow across the workspace (Add Expense, Scan Receipt / Log with AI, Add Split, Settle Up, New Split
// Group, and Set Monthly Budget) using one-shot `?add=` deep-links so `app/_frame/` stays decoupled from private
// feature dialogs and per-route message scopes (D225, D232). Part of app/_frame/mobile/.

import { Drawer } from "@primecoderin/fast-ui-react"
import {
  ChevronRight,
  HandCoins,
  PiggyBank,
  ReceiptText,
  Sparkles,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react"
import Link from "next/link"
import { useTranslations } from "next-intl"

import { ROUTES } from "@/shared/config/routes"
import { cn } from "@/shared/lib/utils"

interface MobileQuickAddDrawerProps {
  /** Whether the Quick-Add drawer is currently open. */
  open: boolean
  /** Controlled open-state callback. */
  onOpenChange: (next: boolean) => void
  /** Opens the AI Assistant drawer directly on the current page for prompt/camera receipt entry. */
  onOpenAssistant: () => void
}

interface QuickAddItem {
  id: string
  titleKey: "expenseTitle" | "scanTitle" | "splitTitle" | "settleTitle" | "groupTitle" | "budgetTitle"
  descriptionKey:
    | "expenseDescription"
    | "scanDescription"
    | "splitDescription"
    | "settleDescription"
    | "groupDescription"
    | "budgetDescription"
  icon: LucideIcon
  tileClass: string
  href?: string
}

const SPENDING_ITEMS: readonly QuickAddItem[] = [
  {
    id: "expense",
    titleKey: "expenseTitle",
    descriptionKey: "expenseDescription",
    icon: ReceiptText,
    tileClass: "bg-primary-light text-primary-text",
    href: `${ROUTES.expenses}?add=1`,
  },
  {
    id: "scan",
    titleKey: "scanTitle",
    descriptionKey: "scanDescription",
    icon: Sparkles,
    tileClass: "bg-info-soft text-info-foreground",
  },
  {
    id: "budget",
    titleKey: "budgetTitle",
    descriptionKey: "budgetDescription",
    icon: PiggyBank,
    tileClass: "bg-warning-soft text-warning-foreground",
    href: `${ROUTES.budgets}?add=overall`,
  },
]

const SPLIT_ITEMS: readonly QuickAddItem[] = [
  {
    id: "split",
    titleKey: "splitTitle",
    descriptionKey: "splitDescription",
    icon: Users,
    tileClass: "bg-positive-soft text-positive-foreground",
    href: `${ROUTES.splits}?add=split`,
  },
  {
    id: "settle",
    titleKey: "settleTitle",
    descriptionKey: "settleDescription",
    icon: HandCoins,
    tileClass: "bg-primary-light text-primary-text",
    href: `${ROUTES.splits}?add=settle`,
  },
  {
    id: "group",
    titleKey: "groupTitle",
    descriptionKey: "groupDescription",
    icon: UserPlus,
    tileClass: "bg-subtle text-fg",
    href: `${ROUTES.splits}?add=group`,
  },
]

function QuickAddRow({
  item,
  title,
  description,
  onSelect,
}: {
  item: QuickAddItem
  title: string
  description: string
  onSelect: () => void
}) {
  const Icon = item.icon
  const rowClass =
    "flex w-full items-center justify-between gap-3 p-3.5 text-start transition-colors hover:bg-subtle active:bg-subtle focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none focus-visible:ring-inset"
  const inner = (
    <>
      <div className="flex min-w-0 items-center gap-3">
        <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl", item.tileClass)}>
          <Icon className="size-4.5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-fg">{title}</p>
          <p className="truncate text-xs text-fg-secondary">{description}</p>
        </div>
      </div>
      <ChevronRight className="size-4 shrink-0 text-fg-tertiary" aria-hidden="true" />
    </>
  )
  if (item.href) {
    return (
      <Link href={item.href} onClick={onSelect} className={rowClass}>
        {inner}
      </Link>
    )
  }
  return (
    <button type="button" onClick={onSelect} className={rowClass}>
      {inner}
    </button>
  )
}

/** Mobile Quick-Add action sheet surfacing all expense, AI scan, budget, and split creation flows. */
export function MobileQuickAddDrawer({ open, onOpenChange, onOpenAssistant }: MobileQuickAddDrawerProps) {
  const t = useTranslations("app")
  const close = () => onOpenChange(false)

  const sections = [
    { id: "spending", label: t("quickAdd.spendingGroup"), items: SPENDING_ITEMS },
    { id: "splits", label: t("quickAdd.splitsGroup"), items: SPLIT_ITEMS },
  ]

  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      side="end"
      title={t("quickAdd.title")}
      className="w-full sm:w-[min(22rem,90vw)]"
    >
      <div className="safe-area-bottom flex flex-col gap-4">
        {sections.map((section) => (
          <section key={section.id} aria-labelledby={`quick-add-${section.id}`} className="flex flex-col gap-2">
            <h2
              id={`quick-add-${section.id}`}
              className="px-1 text-xs font-semibold tracking-wider text-fg-secondary uppercase"
            >
              {section.label}
            </h2>
            <ul className="divide-y divide-line-subtle overflow-hidden rounded-2xl border border-line-subtle bg-surface">
              {section.items.map((item) => (
                <li key={item.id}>
                  <QuickAddRow
                    item={item}
                    title={t(`quickAdd.${item.titleKey}`)}
                    description={t(`quickAdd.${item.descriptionKey}`)}
                    onSelect={() => {
                      close()
                      if (item.id === "scan") onOpenAssistant()
                    }}
                  />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Drawer>
  )
}
