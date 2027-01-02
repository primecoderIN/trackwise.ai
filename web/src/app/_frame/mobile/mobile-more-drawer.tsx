"use client"

// Mobile "More" navigation drawer (< 768px): surfaces the PWA Home Screen install banner, secondary workspace
// destinations (Budgets, Categories, Reports, Settings), account UserMenu, language switcher, and theme toggle.
// Part of app/_frame/mobile/.

import { Drawer, useAppToast } from "@primecoderin/fast-ui-react"
import { ChevronRight } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useTranslations } from "next-intl"

import { useUpdatePreferences } from "@/features/account"
import { UserMenu } from "@/features/auth"
import { LanguageMenu, type Language } from "@/shared/i18n"
import { useMessageOf } from "@/shared/lib/use-message-of"
import { cn } from "@/shared/lib/utils"
import { ModeToggle } from "@/shared/theme"

import { InstallAppButton } from "../install-app-button"
import { currentPageFor, MORE_PAGES } from "../pages"

interface MobileMoreDrawerProps {
  /** Whether the mobile "More" drawer is open. */
  open: boolean
  /** Controlled open-state callback. */
  onOpenChange: (next: boolean) => void
}

/** Mobile secondary menu drawer opened from the "More" tab in `MobileBottomNav`. */
export function MobileMoreDrawer({ open, onOpenChange }: MobileMoreDrawerProps) {
  const pathname = usePathname()
  const t = useTranslations("app")
  const toast = useAppToast()
  const messageOf = useMessageOf()
  const updatePreferences = useUpdatePreferences()
  const activePage = currentPageFor(pathname)
  const close = () => onOpenChange(false)

  function persistLanguage(next: Language) {
    updatePreferences.mutate({ preferred_language: next }, { onError: (error) => toast.error(messageOf(error)) })
  }

  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      side="end"
      title={t("mobileNav.moreTitle")}
      className="w-full sm:w-[min(22rem,90vw)]"
      footer={
        <div className="safe-area-bottom flex w-full items-center justify-between gap-2">
          <UserMenu />
          <div className="flex shrink-0 items-center gap-1">
            <LanguageMenu onSelect={persistLanguage} />
            <ModeToggle />
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-3.5">
        <InstallAppButton banner onInstalled={close} />

        <nav
          aria-label={t("mobileNav.moreTitle")}
          className="overflow-hidden rounded-2xl border border-line-subtle bg-surface"
        >
          <ul className="divide-y divide-line-subtle">
            {MORE_PAGES.map((page) => {
              const Icon = page.icon
              const active = activePage?.path === page.path
              return (
                <li key={page.path}>
                  <Link
                    href={page.path}
                    onClick={close}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex items-center justify-between gap-3 p-3.5 transition-colors focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none focus-visible:ring-inset",
                      active ? "bg-primary-light/60" : "hover:bg-subtle",
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={cn(
                          "flex size-10 shrink-0 items-center justify-center rounded-xl",
                          active ? "bg-primary text-on-primary" : "bg-subtle text-fg",
                        )}
                      >
                        <Icon className="size-4.5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className={cn("truncate text-sm font-semibold", active ? "text-primary-text" : "text-fg")}>
                          {t(`pages.${page.name}`)}
                        </p>
                        <p className="truncate text-xs text-fg-secondary">
                          {t(`mobileNav.moreDescriptions.${page.name}`)}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="size-4 shrink-0 text-fg-tertiary" aria-hidden="true" />
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>
      </div>
    </Drawer>
  )
}
