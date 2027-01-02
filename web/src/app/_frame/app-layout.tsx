"use client"

// The frame around every signed-in page: collapsible desktop sidebar (`md+`) or mobile bottom tab bar + More sheet
// (`< md`), TopBar (contextual breadcrumb, search palette, Privacy Mode toggle, global Add Expense CTA, and Assistant
// toggle), offline PWA banner, keyboard shortcuts via fast-ui-react's useHotkeys, command palette, welcome dialog,
// and responsive Assistant drawer or ResizablePanels split view.

import { Drawer, ResizablePanels } from "@primecoderin/fast-ui-react"
import { useDisclosure, useHotkeys, useMediaQuery, useOnline } from "@primecoderin/fast-ui-react/hooks"
import { WifiOff } from "lucide-react"
import { usePathname } from "next/navigation"
import { useTranslations } from "next-intl"
import { Suspense, useState, useSyncExternalStore, type ReactNode } from "react"

import { ChatPanel } from "@/features/assistant"
import { ErrorBoundary } from "@/shared/components/error-boundary"
import { PageSkeleton } from "@/shared/components/page-skeleton"
import { SectionError } from "@/shared/components/section-error"
import { useMessageOf } from "@/shared/lib/use-message-of"
import { cn } from "@/shared/lib/utils"
import { usePrivacyMode } from "@/shared/privacy"

import { AppSidebar } from "./app-sidebar"
import { AssistantModals } from "./assistant-modals"
import { CommandPalette } from "./command-palette"
import { MobileBottomNav } from "./mobile/mobile-bottom-nav"
import { MobileMoreDrawer } from "./mobile/mobile-more-drawer"
import { MobileQuickAddDrawer } from "./mobile/mobile-quick-add-drawer"
import { SPLIT_CHAT_GUTTER, TopBar, WORKSPACE_GUTTER } from "./top-bar"
import { useAssistantUiBridge } from "./use-assistant-ui-bridge"
import { useSyncUserLanguage } from "./use-sync-user-language"
import { WelcomeDialog } from "./welcome-dialog"

const NOOP_SUBSCRIBE = () => () => {}
const COMPACT_CHAT_QUERY = "(max-width: 1023px)"
const COMPACT_NAV_QUERY = "(max-width: 767px)"

function useIsApplePlatform(): boolean {
  return useSyncExternalStore(
    NOOP_SUBSCRIBE,
    () => typeof navigator !== "undefined" && /Mac|iPhone|iPad|iPod/i.test(navigator.userAgent),
    () => false,
  )
}

function Page({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const t = useTranslations("app")
  const messageOf = useMessageOf()
  return (
    <ErrorBoundary
      key={pathname}
      fallback={(error, reset) => <SectionError title={t("errors.page")} message={messageOf(error)} onRetry={reset} />}
    >
      <Suspense fallback={<PageSkeleton />}>{children}</Suspense>
    </ErrorBoundary>
  )
}

function OfflineBanner() {
  const tCommon = useTranslations("common")
  return (
    <output
      aria-live="polite"
      className="flex items-center justify-center gap-2 border-b border-warning/30 bg-warning-soft px-4 py-1.5 text-xs font-medium text-warning-foreground"
    >
      <WifiOff className="size-3.5 shrink-0" aria-hidden="true" />
      <span>{tCommon("network.offline")}</span>
    </output>
  )
}

/**
 * The frame around every signed-in page: collapsible desktop sidebar / mobile drawer, contextual top bar with quick
 * actions, offline PWA status banner, welcome dialog, and Assistant drawer or ResizablePanels split view.
 */
export function AppLayout({ children }: { children: ReactNode }) {
  useSyncUserLanguage()
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const mobileNav = useDisclosure()
  const quickAdd = useDisclosure()
  const chat = useDisclosure()
  const palette = useDisclosure()
  const compactChat = useMediaQuery(COMPACT_CHAT_QUERY)
  const compactNav = useMediaQuery(COMPACT_NAV_QUERY)
  const online = useOnline()
  const isMac = useIsApplePlatform()
  const { toggle: togglePrivacy } = usePrivacyMode()
  const t = useTranslations("app")
  const tCommon = useTranslations("common")
  const messageOf = useMessageOf()
  const splitChatOpen = chat.open && !compactChat

  function handleToggleSidebar() {
    if (compactNav) mobileNav.onToggle()
    else setSidebarCollapsed((collapsed) => !collapsed)
  }

  function handleSidebarAction(action: "collapse" | "expand" | "toggle") {
    if (compactNav) {
      if (action === "collapse") mobileNav.onClose()
      else if (action === "expand") mobileNav.onOpen()
      else mobileNav.onToggle()
    } else {
      if (action === "collapse") setSidebarCollapsed(true)
      else if (action === "expand") setSidebarCollapsed(false)
      else setSidebarCollapsed((collapsed) => !collapsed)
    }
  }

  const modals = useAssistantUiBridge({
    onSidebarAction: handleSidebarAction,
    onOpenPalette: palette.onOpen,
  })

  useHotkeys([
    ["mod+j", chat.onToggle, { enableOnEditable: true }],
    ["mod+b", handleToggleSidebar, { enableOnEditable: true }],
    ["mod+shift+h", togglePrivacy],
  ])

  const panel = (
    <ErrorBoundary
      fallback={(error, reset) => (
        <SectionError title={t("errors.assistant")} message={messageOf(error)} onRetry={reset} />
      )}
    >
      <ChatPanel onClose={chat.onClose} />
    </ErrorBoundary>
  )

  const pageBody = (
    <div
      className={cn(
        "h-full overflow-x-hidden overflow-y-auto py-3.5 md:py-6",
        splitChatOpen ? SPLIT_CHAT_GUTTER : WORKSPACE_GUTTER,
      )}
    >
      <Page>{children}</Page>
    </div>
  )

  // Always keep ResizablePanels mounted with panel "page" at index 0 so toggling the desktop split chat (or crossing
  // the 1023px drawer breakpoint) never unmounts the active page or resets its scroll position, while preserving
  // drag-to-resize when the split chat is open.
  const panels = splitChatOpen
    ? [
        { id: "page", defaultSize: 66, minSize: 40, content: pageBody },
        { id: "chat", defaultSize: 34, minSize: 25, content: panel },
      ]
    : [{ id: "page", defaultSize: 100, minSize: 40, content: pageBody }]

  return (
    <div className="safe-area-shell flex h-dvh w-full overflow-hidden bg-canvas text-fg">
      <aside
        className={cn(
          "hidden shrink-0 border-e border-line-subtle bg-surface transition-[width] duration-200 md:block",
          sidebarCollapsed ? "w-16" : "w-64",
        )}
      >
        <AppSidebar collapsed={sidebarCollapsed} />
      </aside>

      {compactNav && (
        <>
          <MobileMoreDrawer
            open={mobileNav.open}
            onOpenChange={(next) => {
              if (next) quickAdd.onClose()
              mobileNav.onOpenChange(next)
            }}
          />
          <MobileQuickAddDrawer
            open={quickAdd.open}
            onOpenChange={(next) => {
              if (next) mobileNav.onClose()
              quickAdd.onOpenChange(next)
            }}
            onOpenAssistant={chat.onOpen}
          />
        </>
      )}

      <div className="flex h-full min-w-0 flex-1 flex-col overflow-hidden">
        <TopBar
          chatOpen={chat.open}
          isMac={isMac}
          onToggleSidebar={handleToggleSidebar}
          onToggleChat={chat.onToggle}
          onOpenPalette={palette.onOpen}
        />
        {!online && <OfflineBanner />}
        <CommandPalette open={palette.open} onOpenChange={palette.onOpenChange} onToggleChat={chat.onToggle} />
        <WelcomeDialog onOpenChat={chat.onOpen} />
        <AssistantModals
          signOutOpen={modals.signOutOpen}
          onSignOutOpenChange={modals.setSignOutOpen}
          joinInviteOpen={modals.joinInviteOpen}
          onJoinInviteOpenChange={modals.setJoinInviteOpen}
          iosInstallOpen={modals.iosInstallOpen}
          onIosInstallOpenChange={modals.setIosInstallOpen}
          inviteLink={modals.inviteLink}
          onClearInviteLink={modals.clearInviteLink}
        />

        <ResizablePanels
          orientation="horizontal"
          className="min-h-0 flex-1"
          labels={{ resize: () => tCommon("ui.resizePanels") }}
          panels={panels}
        />

        <MobileBottomNav
          addOpen={quickAdd.open}
          onToggleAdd={() => {
            if (!quickAdd.open) mobileNav.onClose()
            quickAdd.onToggle()
          }}
          moreOpen={mobileNav.open}
          onToggleMore={() => {
            if (!mobileNav.open) quickAdd.onClose()
            mobileNav.onToggle()
          }}
          onNavigate={() => {
            mobileNav.onClose()
            quickAdd.onClose()
          }}
        />

        {compactChat && (
          <Drawer
            open={chat.open}
            onOpenChange={chat.onOpenChange}
            title={t("assistant.title")}
            hideTitle
            side="end"
            padding="none"
            className="w-full sm:w-[min(28rem,92vw)]"
          >
            {panel}
          </Drawer>
        )}
      </div>
    </div>
  )
}
