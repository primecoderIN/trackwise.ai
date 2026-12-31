"use client"

// The providers: app-wide services that any component below them can reach through React context. Part of the
// app composition (app/). Used once, by client-root.tsx, around the page.

import { DesignSystemProvider, type ToastLabelsInput } from "@primecoderin/fast-ui-react"
import { QueryClientProvider } from "@tanstack/react-query"
import { useTranslations } from "next-intl"
import { useMemo, type ReactNode } from "react"

import { AuthProvider } from "@/features/auth"
import { ToastBridge } from "@/shared/components/toast-bridge"
import { useLanguage } from "@/shared/i18n/use-language"
import { PrivacyModeProvider } from "@/shared/privacy"
import { ThemePersistGuard, ThemeProvider, useTheme } from "@/shared/theme"
import { readDocumentTheme } from "@/shared/theme/apply-theme"

import { queryClient } from "./query-client"

function DesignSystemBridge({ children }: { children: ReactNode }) {
  const { resolvedTheme } = useTheme()
  const { dir } = useLanguage()
  const t = useTranslations("common")

  const toastLabels = useMemo<ToastLabelsInput>(
    () => ({
      titles: {
        success: t("toast.titles.success"),
        error: t("toast.titles.error"),
        warning: t("toast.titles.warning"),
        info: t("toast.titles.info"),
      },
      dismiss: t("toast.dismiss"),
      region: t("toast.region"),
    }),
    [t],
  )

  // Read the boot-scripted attribute first so DesignSystemProvider's mount effect is a no-op during hydration,
  // while ThemeProvider owns every user and OS switch through applyResolvedTheme.
  const providerTheme = readDocumentTheme() ?? resolvedTheme

  return (
    <DesignSystemProvider themeMode={providerTheme} direction={dir} toastLabels={toastLabels}>
      <ThemePersistGuard />
      <ToastBridge />
      {children}
    </DesignSystemProvider>
  )
}

/**
 * Everything the whole app shares: server data (TanStack Query), theme state, @primecoderin/fast-ui-react's
 * DesignSystemProvider, and the decoupled auth provider (`AuthProvider`).
 */
export function Providers({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <DesignSystemBridge>
          <PrivacyModeProvider>
            <AuthProvider>{children}</AuthProvider>
          </PrivacyModeProvider>
        </DesignSystemBridge>
      </ThemeProvider>
    </QueryClientProvider>
  )
}
