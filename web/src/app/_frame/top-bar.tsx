"use client"

// Workspace top bar: sidebar toggle, breadcrumb, command palette trigger, Privacy Mode balance toggle,
// global Add Expense CTA, and Assistant toggle. Part of app/_frame/.

import { Button, Kbd, Separator } from "@primecoderin/fast-ui-react"
import { ChevronRight, Eye, EyeOff, PanelLeft, Plus, Search, Sparkles, Wallet } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useTranslations } from "next-intl"

import { linkButtonClass } from "@/shared/components/link-button"
import { NavProgressBar } from "@/shared/components/nav-progress-bar"
import { APP_NAME } from "@/shared/config/app"
import { ROUTES } from "@/shared/config/routes"
import { usePrivacyMode } from "@/shared/privacy"

import { currentPageFor } from "./pages"

export const WORKSPACE_GUTTER = "px-4 sm:px-6 lg:px-10 xl:px-16"
export const SPLIT_CHAT_GUTTER = "px-4 sm:px-6 lg:px-8"

interface TopBarProps {
  chatOpen: boolean
  isMac: boolean
  onToggleSidebar: () => void
  onToggleChat: () => void
  onOpenPalette: () => void
}

/** Contextual full-width workspace header with navigation breadcrumb, quick actions, and Privacy Mode toggle. */
export function TopBar({ chatOpen, isMac, onToggleSidebar, onToggleChat, onOpenPalette }: TopBarProps) {
  const pathname = usePathname()
  const t = useTranslations("app")
  const tCommon = useTranslations("common")
  const { hidden, toggle: togglePrivacy } = usePrivacyMode()
  const currentPage = currentPageFor(pathname)
  const groupLabel = currentPage ? t(`groups.${currentPage.group}`) : null
  const pageTitle = currentPage ? t(`pages.${currentPage.name}`) : APP_NAME
  const paletteShortcut = isMac ? t("palette.macShortcut") : t("palette.shortcut")
  const chatShortcut = isMac ? t("topBar.macChatShortcut") : t("topBar.chatShortcut")
  const privacyShortcut = isMac ? t("topBar.macPrivacyShortcut") : t("topBar.privacyShortcut")
  const privacyLabel = hidden
    ? t("topBar.showBalances", { shortcut: privacyShortcut })
    : t("topBar.hideBalances", { shortcut: privacyShortcut })

  return (
    <header className="relative flex h-13 shrink-0 items-center gap-2 border-b border-line-subtle bg-surface/95 px-4 backdrop-blur-md md:h-14 md:bg-surface/90 md:px-6">
      <Link
        href={ROUTES.dashboard}
        aria-label={t("topBar.brandHome", { app: APP_NAME })}
        className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary text-on-primary shadow-primary focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none md:hidden"
      >
        <Wallet className="size-4" aria-hidden="true" />
      </Link>

      <Button
        variant="icon"
        size="small"
        icon={<PanelLeft />}
        aria-label={tCommon("ui.toggleSidebar")}
        onClick={onToggleSidebar}
        className="-ms-1 hidden shrink-0 md:inline-flex"
      />
      <Separator orientation="vertical" className="mx-1 hidden h-4 md:block" />
      <div className="flex min-w-0 items-center gap-1.5 text-sm">
        {groupLabel && (
          <>
            <span className="hidden truncate text-fg-secondary md:inline">{groupLabel}</span>
            <ChevronRight className="hidden size-3.5 shrink-0 text-fg-tertiary md:inline" aria-hidden="true" />
          </>
        )}
        <span className="truncate text-base font-semibold tracking-tight text-fg md:text-sm md:tracking-normal">
          {pageTitle}
        </span>
      </div>

      <div className="ms-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
        <Button
          variant="secondary"
          size="small"
          onClick={onOpenPalette}
          aria-label={t("palette.open")}
          icon={<Search />}
          className="max-md:size-9 max-md:px-0 md:px-2.5"
        >
          <span className="hidden lg:inline">{t("palette.open")}</span>
          <Kbd className="hidden min-w-11 justify-center md:inline-flex">{paletteShortcut}</Kbd>
        </Button>

        <Button
          variant={hidden ? "secondary" : "icon"}
          size="small"
          icon={hidden ? <EyeOff /> : <Eye />}
          aria-label={privacyLabel}
          title={privacyLabel}
          aria-pressed={hidden}
          onClick={togglePrivacy}
          className="shrink-0 max-md:size-9"
        />

        <Link
          href={`${ROUTES.expenses}?add=1`}
          aria-label={t("topBar.addExpense")}
          className={linkButtonClass({
            variant: "primary",
            size: "small",
            className: "hidden px-2.5 md:inline-flex",
          })}
        >
          <Plus className="size-3.5" aria-hidden="true" />
          <span>{t("topBar.addExpense")}</span>
        </Link>

        <Button
          variant={chatOpen ? "primary" : "secondary"}
          size="small"
          onClick={onToggleChat}
          aria-pressed={chatOpen}
          aria-label={t("assistant.open")}
          title={t("topBar.assistantShortcut", { shortcut: chatShortcut })}
          icon={<Sparkles />}
          className="max-md:h-9 max-md:px-2.5 md:px-2.5"
        >
          <span className="text-xs font-semibold md:hidden">{t("mobileNav.aiShort")}</span>
          <span className="hidden md:inline">{t("assistant.open")}</span>
        </Button>
      </div>
      <NavProgressBar />
    </header>
  )
}
