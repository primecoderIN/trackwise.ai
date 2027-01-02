"use client"

// Mobile-only (< 768px) bottom tab bar providing native-app thumb navigation: Home, Expenses, raised center "+ Add"
// CTA, Splits, and More. Hidden on `md` and wider viewports so desktop sidebar navigation stays unchanged.
// Part of app/_frame/mobile/.

import { LayoutDashboard, MoreHorizontal, Plus, ReceiptText, Users, type LucideIcon } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useTranslations } from "next-intl"

import { ROUTES } from "@/shared/config/routes"
import { cn } from "@/shared/lib/utils"

import { isMorePagePath } from "../pages"

interface MobileBottomNavProps {
  /** Whether the secondary "More" navigation drawer is currently open. */
  moreOpen: boolean
  /** Toggles the secondary "More" navigation drawer. */
  onToggleMore: () => void
  /** Closes the "More" drawer when tapping a primary route tab. */
  onNavigate?: () => void
}

interface PrimaryTab {
  path: string
  labelKey: "home" | "expenses" | "splits"
  icon: LucideIcon
}

const LEFT_TABS: readonly PrimaryTab[] = [
  { path: ROUTES.dashboard, labelKey: "home", icon: LayoutDashboard },
  { path: ROUTES.expenses, labelKey: "expenses", icon: ReceiptText },
]

const SPLIT_TAB: PrimaryTab = { path: ROUTES.splits, labelKey: "splits", icon: Users }

function matchesRoute(pathname: string, target: string): boolean {
  return pathname === target || pathname.startsWith(`${target}/`)
}

function TabLink({
  tab,
  active,
  label,
  onNavigate,
}: {
  tab: PrimaryTab
  active: boolean
  label: string
  onNavigate?: () => void
}) {
  const Icon = tab.icon
  return (
    <Link
      href={tab.path}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-xl py-1 transition-colors focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none",
        active ? "font-semibold text-primary-text" : "font-medium text-fg-secondary hover:text-fg",
      )}
    >
      <span
        className={cn(
          "flex h-6 w-10 items-center justify-center rounded-full transition-colors",
          active && "bg-primary-light",
        )}
      >
        <Icon className="size-4.5" aria-hidden="true" />
      </span>
      <span className="max-w-full truncate px-1 text-[11px] leading-tight">{label}</span>
    </Link>
  )
}

/** Pinned mobile bottom tab bar (`md:hidden`) with raised center Add Expense action and safe-area home-indicator padding. */
export function MobileBottomNav({ moreOpen, onToggleMore, onNavigate }: MobileBottomNavProps) {
  const pathname = usePathname()
  const t = useTranslations("app")
  const moreActive = moreOpen || isMorePagePath(pathname)

  return (
    <nav
      aria-label={t("mobileNav.label")}
      className="safe-area-bottom z-20 shrink-0 border-t border-line-subtle bg-surface/95 px-2 pt-1.5 backdrop-blur-md md:hidden"
    >
      <div className="grid grid-cols-5 items-center">
        {LEFT_TABS.map((tab) => (
          <TabLink
            key={tab.path}
            tab={tab}
            active={!moreOpen && matchesRoute(pathname, tab.path)}
            label={t(`mobileNav.${tab.labelKey}`)}
            onNavigate={onNavigate}
          />
        ))}

        <div className="-mt-4 flex flex-col items-center">
          <Link
            href={`${ROUTES.expenses}?add=1`}
            onClick={onNavigate}
            aria-label={t("topBar.addExpense")}
            className="flex size-11 items-center justify-center rounded-2xl bg-primary text-on-primary shadow-primary transition-transform active:scale-95 focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none"
          >
            <Plus className="size-5 stroke-[2.5]" aria-hidden="true" />
          </Link>
          <span className="mt-0.5 text-[11px] leading-tight font-medium text-fg-secondary">{t("mobileNav.add")}</span>
        </div>

        <TabLink
          tab={SPLIT_TAB}
          active={!moreOpen && matchesRoute(pathname, SPLIT_TAB.path)}
          label={t(`mobileNav.${SPLIT_TAB.labelKey}`)}
          onNavigate={onNavigate}
        />

        <button
          type="button"
          onClick={onToggleMore}
          aria-expanded={moreOpen}
          className={cn(
            "flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-xl py-1 transition-colors focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none",
            moreActive ? "font-semibold text-primary-text" : "font-medium text-fg-secondary hover:text-fg",
          )}
        >
          <span
            className={cn(
              "flex h-6 w-10 items-center justify-center rounded-full transition-colors",
              moreActive && "bg-primary-light",
            )}
          >
            <MoreHorizontal className="size-4.5" aria-hidden="true" />
          </span>
          <span className="max-w-full truncate px-1 text-[11px] leading-tight">{t("mobileNav.more")}</span>
        </button>
      </div>
    </nav>
  )
}
