"use client"

// Standalone appearance and 6-colour theme switcher for server-rendered public pages (which render outside
// DesignSystemProvider). Powered exclusively by @primecoderin/fast-ui-react (`applyTheme`, `applyThemePreference`)
// and `@primecoderin/fast-ui-react/hooks` (`useLocalStorage`, `useHydrated`).

import { applyTheme, applyThemePreference } from "@primecoderin/fast-ui-react"
import { useHydrated, useLocalStorage } from "@primecoderin/fast-ui-react/hooks"
import { useEffect } from "react"

import { syncAccentFavicon } from "@/shared/theme/favicon-sync"
import { ThemeSwitcherMenu } from "@/shared/theme/mode-toggle"
import {
  ACCENT_STORAGE_KEY,
  ACCENT_STORAGE_OPTIONS,
  ACCENT_THEMES,
  DEFAULT_ACCENT,
  DEFAULT_THEME,
  THEME_STORAGE_KEY,
  THEME_STORAGE_OPTIONS,
} from "@/shared/theme/theme-constants"

/** Opens the Light/Dark/System + 6-colour theme menu on public pages using fast-ui-react's own theme helpers. */
export function PublicThemeToggle() {
  const hydrated = useHydrated()
  const [theme, setTheme] = useLocalStorage(THEME_STORAGE_KEY, DEFAULT_THEME, THEME_STORAGE_OPTIONS)
  const [accent, setAccent] = useLocalStorage(ACCENT_STORAGE_KEY, DEFAULT_ACCENT, ACCENT_STORAGE_OPTIONS)

  useEffect(() => {
    if (!hydrated) return
    return applyThemePreference(theme)
  }, [hydrated, theme])

  useEffect(() => {
    if (!hydrated) return
    applyTheme(ACCENT_THEMES[accent])
    syncAccentFavicon(accent)
  }, [hydrated, accent])

  return <ThemeSwitcherMenu theme={theme} accent={accent} onThemeChange={setTheme} onAccentChange={setAccent} />
}
