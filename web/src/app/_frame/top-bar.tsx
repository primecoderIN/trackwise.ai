"use client"

// Workspace top bar: sidebar toggle, breadcrumb, command palette trigger, Privacy Mode balance toggle,
// global Add Expense CTA, and Assistant toggle. Part of app/_frame/.

import { Button, Kbd, Separator } from "@primecoderin/fast-ui-react"
import { ChevronRight, Eye, EyeOff, PanelLeft, Plus, Search, Sparkles } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useTranslations } from "next-intl"

import { linkButtonClass } from "@/shared/components/link-button"
import { NavProgressBar } from "@/shared/components/nav-progress-bar"
import { APP_NAME } from "@/shared/config/app"
import { ROUTES } from "@/shared/config/routes"
import { usePrivacyMode } from "@/shared/privacy"
import { cn } from "@/shared/lib/utils"

import { currentPageFor } from "./pages"

/**
 * The workspace's content column: centred, capped, with one fixed set of side gutters. The top bar and every page use
 * it, so nothing moves sideways when the assistant opens or closes.
 */
export const WORKSPACE_CONTAINER = "mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8"
/** The desktop assistant column's width: a third of the workspace, never narrower than 20rem or wider than 30rem. */
export const SPLIT_CHAT_WIDTH = "w-[clamp(20rem,34%,30rem)]"

interface TopBarProps {
  chatOpen: boolean
  isMac: boolean
  onToggleSidebar: () => void
  onToggleChat: () => void
  onOpenPalette: () => void
}

/** Contextual workspace header with navigation breadcrumb, quick actions, and Privacy Mode toggle. */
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
    <header className="relative h-14 shrink-0 border-b border-line-subtle bg-surface/90 backdrop-blur-md">
      <div className={cn(WORKSPACE_CONTAINER, "flex h-full items-center gap-1.5 sm:gap-2")}>
        <Button
          variant="icon"
          size="small"
          icon={<PanelLeft />}
          aria-label={tCommon("ui.toggleSidebar")}
          onClick={onToggleSidebar}
          className="-ms-1 shrink-0"
        />
        <Separator orientation="vertical" className="mx-0.5 h-4 sm:mx-1" />
        <div className="flex min-w-0 items-center gap-1.5 text-sm">
          {groupLabel && (
            <>
              <span className="hidden truncate text-fg-secondary sm:inline">{groupLabel}</span>
              <ChevronRight className="hidden size-3.5 shrink-0 text-fg-tertiary sm:inline" aria-hidden="true" />
            </>
          )}
          <span className="truncate font-semibold text-fg">{pageTitle}</span>
        </div>

        <div className="ms-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
          <Button
            variant="secondary"
            size="small"
            onClick={onOpenPalette}
            aria-label={t("palette.open")}
            icon={<Search />}
            className="px-2 sm:px-2.5"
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
            className="shrink-0"
          />

          <Link
            href={`${ROUTES.expenses}?add=1`}
            aria-label={t("topBar.addExpense")}
            className={linkButtonClass({ variant: "primary", size: "small", className: "px-2 sm:px-2.5" })}
          >
            <Plus className="size-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{t("topBar.addExpense")}</span>
          </Link>

          <Button
            variant={chatOpen ? "primary" : "secondary"}
            size="small"
            onClick={onToggleChat}
            aria-pressed={chatOpen}
            aria-label={t("assistant.open")}
            title={t("topBar.assistantShortcut", { shortcut: chatShortcut })}
            icon={<Sparkles />}
            className="px-2 sm:px-2.5"
          >
            <span className="hidden sm:inline">{t("assistant.open")}</span>
          </Button>
        </div>
      </div>
      <NavProgressBar />
    </header>
  )
}
