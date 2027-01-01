"use client"

// Thin preference state provider powered exclusively by @primecoderin/fast-ui-react (`applyTheme`, `applyThemePreference`)
// and `@primecoderin/fast-ui-react/hooks` (`useLocalStorage`, `useColorScheme`, `useHydrated`). All DOM attribute
// updates, system dark-mode tracking, transition freezing, View Transitions, and `<style id="fast-theme">` management
// are performed natively by `DesignSystemProvider`.

import { applyTheme, applyThemePreference } from "@primecoderin/fast-ui-react"
import { useColorScheme, useHydrated, useLocalStorage } from "@primecoderin/fast-ui-react/hooks"
import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from "react"

import { syncAccentFavicon } from "./favicon-sync"
import {
  ACCENT_STORAGE_KEY,
  ACCENT_STORAGE_OPTIONS,
  ACCENT_THEMES,
  DEFAULT_ACCENT,
  DEFAULT_THEME,
  THEME_STORAGE_KEY,
  THEME_STORAGE_OPTIONS,
  type ResolvedTheme,
} from "./theme-constants"
import { ThemeContext, useTheme } from "./theme-context"

/**
 * Persists `theme` and `accent` via fast-ui-react's `useLocalStorage` (SSR-safe with automatic same-tab and cross-tab
 * sync) and feeds `DesignSystemProvider` in `app/_shell/providers.tsx`.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const hydrated = useHydrated()
  const [theme, setTheme] = useLocalStorage(THEME_STORAGE_KEY, DEFAULT_THEME, THEME_STORAGE_OPTIONS)
  const [accent, setAccent] = useLocalStorage(ACCENT_STORAGE_KEY, DEFAULT_ACCENT, ACCENT_STORAGE_OPTIONS)
  const systemScheme = useColorScheme("light")
  const resolvedTheme: ResolvedTheme = theme === "system" ? systemScheme : theme

  useEffect(() => {
    if (hydrated) syncAccentFavicon(accent)
  }, [hydrated, accent])

  const value = useMemo(
    () => ({ theme, resolvedTheme, setTheme, accent, setAccent }),
    [theme, resolvedTheme, setTheme, accent, setAccent],
  )

  return <ThemeContext value={value}>{children}</ThemeContext>
}

/**
 * Re-applies the user's chosen `theme` and `createTheme` accent through fast-ui-react right after
 * `DesignSystemProvider`'s unmount cleanup runs, so navigating from `/sign-in` to a server-rendered public route
 * keeps the active theme seamless. Must render inside `<DesignSystemProvider>`.
 */
export function ThemePersistGuard() {
  const { theme, accent } = useTheme()
  const latestRef = useRef({ theme, accent })

  useLayoutEffect(() => {
    latestRef.current = { theme, accent }
  }, [theme, accent])

  useLayoutEffect(() => {
    return () => {
      const stop = applyThemePreference(latestRef.current.theme)
      stop()
      applyTheme(ACCENT_THEMES[latestRef.current.accent])
    }
  }, [])

  return null
}
