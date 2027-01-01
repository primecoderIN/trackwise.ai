"use client"

// The frame around every signed-in page: collapsible desktop sidebar / mobile drawer, TopBar (contextual
// breadcrumb, search palette, Privacy Mode toggle, global Add Expense CTA, and Assistant toggle), offline PWA
// banner, keyboard shortcuts via fast-ui-react's useHotkeys, command palette, welcome dialog, and responsive
// Assistant drawer or ResizablePanels split view.

import { Drawer } from "@primecoderin/fast-ui-react"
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
import { CommandPalette } from "./command-palette"
import { SPLIT_CHAT_WIDTH, TopBar, WORKSPACE_CONTAINER } from "./top-bar"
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

  // One scroll container whose position in the tree never changes, whether the assistant is open, closed, or a
  // drawer: React keeps the page (its scroll position, state and measured charts) alive across every toggle. The
  // gutter is always reserved so a scrollbar appearing never reflows the content sideways.
  const pageBody = (
    <div className="h-full overflow-x-hidden overflow-y-auto py-4 [scrollbar-gutter:stable] sm:py-6">
      <div className={WORKSPACE_CONTAINER}>
        <Page>{children}</Page>
      </div>
    </div>
  )

  return (
    <div className="safe-area-shell flex h-svh w-full overflow-hidden bg-canvas text-fg">
      <aside
        className={cn(
          "hidden shrink-0 border-e border-line-subtle bg-surface transition-[width] duration-200 md:block",
          sidebarCollapsed ? "w-16" : "w-64",
        )}
      >
        <AppSidebar collapsed={sidebarCollapsed} />
      </aside>

      <Drawer
        open={mobileNav.open}
        onOpenChange={mobileNav.onOpenChange}
        title={tCommon("ui.sidebarTitle")}
        hideTitle
        side="start"
        padding="none"
        className="w-[min(18rem,85vw)]"
      >
        <AppSidebar collapsed={false} onNavigate={mobileNav.onClose} />
      </Drawer>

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

        <div className="flex min-h-0 flex-1 overflow-hidden">
          <div className="min-h-0 min-w-0 flex-1 overflow-hidden">{pageBody}</div>
          {splitChatOpen && (
            <section
              aria-label={t("assistant.title")}
              className={cn("h-full shrink-0 overflow-hidden", SPLIT_CHAT_WIDTH)}
            >
              {panel}
            </section>
          )}
        </div>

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
