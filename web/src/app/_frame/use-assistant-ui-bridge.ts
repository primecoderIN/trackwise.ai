"use client"

// Connects the AI assistant's `UI_EFFECT` events and live `state.ui` snapshot to the workspace frame (theme, accent,
// privacy mode, language, router destinations, sidebar, command palette, account security, PWA install, and modals).

import { usePathname, useRouter } from "next/navigation"
import { useEffect, useRef, useState } from "react"

import { useInstallApp } from "@/app/_shell/install-prompt"
import { useAssistant } from "@/features/assistant"
import { useAuthRuntime } from "@/features/auth"
import { AGUI } from "@/shared/api/contracts.gen"
import { ROUTES } from "@/shared/config/routes"
import { isLanguage, useLanguage } from "@/shared/i18n"
import { pick } from "@/shared/lib/guards"
import { notifyNavigationStart } from "@/shared/lib/navigation-progress"
import { detectBrowserTimezone } from "@/shared/lib/timezones"
import { usePrivacyMode } from "@/shared/privacy"
import { useTheme } from "@/shared/theme"
import { isAccent, isTheme } from "@/shared/theme/theme-constants"

import type { EphemeralInviteLink } from "./assistant-modals"

const DESTINATION_PATHS: Readonly<Record<string, string>> = {
  [AGUI.uiEffects.destinations.dashboard]: ROUTES.dashboard,
  [AGUI.uiEffects.destinations.expenses]: ROUTES.expenses,
  [AGUI.uiEffects.destinations.expensesNew]: `${ROUTES.expenses}?add=1`,
  [AGUI.uiEffects.destinations.budgets]: ROUTES.budgets,
  [AGUI.uiEffects.destinations.splits]: ROUTES.splits,
  [AGUI.uiEffects.destinations.categories]: ROUTES.categories,
  [AGUI.uiEffects.destinations.reports]: ROUTES.reports,
  [AGUI.uiEffects.destinations.settingsProfile]: ROUTES.settings,
  [AGUI.uiEffects.destinations.settingsPreferences]: `${ROUTES.settings}?section=preferences`,
  [AGUI.uiEffects.destinations.settingsSecurity]: `${ROUTES.settings}?section=security`,
  [AGUI.uiEffects.destinations.settingsDeveloper]: `${ROUTES.settings}?section=developer`,
}

interface BridgeControls {
  onSidebarAction: (action: "collapse" | "expand" | "toggle") => void
  onOpenPalette: () => void
}

/** Wires live UI state and executes schema-checked `UI_EFFECT` events from the web assistant. */
export function useAssistantUiBridge({ onSidebarAction, onOpenPalette }: BridgeControls) {
  const { subscribeUiEffects, setUiStateReader } = useAssistant()
  const { theme, resolvedTheme, setTheme, accent, setAccent } = useTheme()
  const { hidden: privacyHidden, setHidden: setPrivacyHidden, toggle: togglePrivacy } = usePrivacyMode()
  const { setLanguage } = useLanguage()
  const auth = useAuthRuntime()
  const { mode: installMode, triggerInstall } = useInstallApp()
  const router = useRouter()
  const pathname = usePathname()

  const [signOutOpen, setSignOutOpen] = useState(false)
  const [joinInviteOpen, setJoinInviteOpen] = useState(false)
  const [iosInstallOpen, setIosInstallOpen] = useState(false)
  const [inviteLink, setInviteLink] = useState<EphemeralInviteLink | null>(null)

  const latest = useRef({
    theme,
    resolvedTheme,
    setTheme,
    accent,
    setAccent,
    privacyHidden,
    setPrivacyHidden,
    togglePrivacy,
    setLanguage,
    auth,
    installMode,
    triggerInstall,
    router,
    pathname,
    onSidebarAction,
    onOpenPalette,
  })
  useEffect(() => {
    latest.current = {
      theme,
      resolvedTheme,
      setTheme,
      accent,
      setAccent,
      privacyHidden,
      setPrivacyHidden,
      togglePrivacy,
      setLanguage,
      auth,
      installMode,
      triggerInstall,
      router,
      pathname,
      onSidebarAction,
      onOpenPalette,
    }
  })

  useEffect(() => {
    setUiStateReader(() => ({
      theme: latest.current.theme,
      resolved_theme: latest.current.resolvedTheme,
      accent: latest.current.accent,
      privacy_hidden: latest.current.privacyHidden,
      current_page: latest.current.pathname,
      browser_timezone: detectBrowserTimezone(),
    }))
    return () => setUiStateReader(null)
  }, [setUiStateReader])

  useEffect(() => {
    return subscribeUiEffects((effect) => {
      const ctx = latest.current
      const { kinds, themeModes, privacyActions, sidebarActions, dialogs } = AGUI.uiEffects

      if (effect.kind === kinds.setAppearance) {
        if (effect.theme_mode === themeModes.toggle) {
          ctx.setTheme(ctx.resolvedTheme === "dark" ? "light" : "dark")
        } else if (isTheme(effect.theme_mode)) {
          ctx.setTheme(effect.theme_mode)
        }
        if (isAccent(effect.accent)) ctx.setAccent(effect.accent)
        if (effect.privacy_mode === privacyActions.hide) ctx.setPrivacyHidden(true)
        else if (effect.privacy_mode === privacyActions.show) ctx.setPrivacyHidden(false)
        else if (effect.privacy_mode === privacyActions.toggle) ctx.togglePrivacy()
      } else if (effect.kind === kinds.setLanguage && isLanguage(effect.language)) {
        void ctx.setLanguage(effect.language)
      } else if (effect.kind === kinds.navigate) {
        const target = pick(DESTINATION_PATHS, effect.destination)
        if (target) {
          notifyNavigationStart()
          ctx.router.push(target)
        }
      } else if (effect.kind === kinds.sidebar) {
        const act = effect.action
        if (act === sidebarActions.collapse || act === sidebarActions.expand || act === sidebarActions.toggle) {
          ctx.onSidebarAction(act)
        }
      } else if (effect.kind === kinds.openDialog) {
        if (effect.dialog === dialogs.commandPalette) ctx.onOpenPalette()
        else if (effect.dialog === dialogs.accountSecurity && ctx.auth.configured) ctx.auth.openAccountSecurity()
        else if (effect.dialog === dialogs.joinSplitInvite) setJoinInviteOpen(true)
        else if (effect.dialog === dialogs.signOutConfirm) setSignOutOpen(true)
        else if (effect.dialog === dialogs.installPwa) {
          if (ctx.installMode === "ios") setIosInstallOpen(true)
          else if (ctx.installMode === "native") void ctx.triggerInstall()
        } else if (effect.dialog === dialogs.createToken) {
          const params = new URLSearchParams({ section: "developer", newToken: "1" })
          if (typeof effect.token_name === "string" && effect.token_name) params.set("name", effect.token_name)
          if (typeof effect.lifetime_days === "number") params.set("days", String(effect.lifetime_days))
          notifyNavigationStart()
          ctx.router.push(`${ROUTES.settings}?${params.toString()}`)
        }
      } else if (
        effect.kind === kinds.showInviteLink &&
        typeof effect.token === "string" &&
        typeof effect.group_name === "string"
      ) {
        setInviteLink({ groupName: effect.group_name, token: effect.token })
      }
    })
  }, [subscribeUiEffects])

  return {
    signOutOpen,
    setSignOutOpen,
    joinInviteOpen,
    setJoinInviteOpen,
    iosInstallOpen,
    setIosInstallOpen,
    inviteLink,
    clearInviteLink: () => setInviteLink(null),
  }
}
