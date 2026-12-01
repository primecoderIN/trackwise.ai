"use client"

// The theme's provider and unmount guard: tracks the saved theme preference and OS colour scheme without SSR
// hydration mismatches, applies switches through applyResolvedTheme, and stops DesignSystemProvider's unmount cleanup
// from reverting <html data-theme> on client navigation. Part of shared/theme; used by app/_shell/providers.tsx.

import { useEffect, useLayoutEffect, useMemo, useSyncExternalStore, type ReactNode } from "react"
import { flushSync } from "react-dom"

import {
  applyResolvedTheme,
  readDocumentTheme,
  readSavedTheme,
  resolveTheme,
  writeSavedTheme,
  type ResolvedTheme,
} from "./apply-theme"
import { DEFAULT_THEME, PREFERS_DARK_QUERY, THEME_ATTRIBUTE, THEME_STORAGE_KEY, type Theme } from "./theme-constants"
import { ThemeContext } from "./theme-context"

const listeners = new Set<() => void>()

function subscribeStore(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function notifyStore(): void {
  for (const listener of listeners) listener()
}

function getThemeSnapshot(): Theme {
  return readSavedTheme()
}

function getServerThemeSnapshot(): Theme {
  return DEFAULT_THEME
}

function getSystemDarkSnapshot(): boolean {
  return typeof window !== "undefined" && window.matchMedia(PREFERS_DARK_QUERY).matches
}

function getServerSystemDarkSnapshot(): boolean {
  return false
}

function commitStoreUpdate(inViewTransition: boolean): void {
  if (inViewTransition) flushSync(notifyStore)
  else notifyStore()
}

function applyThemePreference(next: Theme): void {
  writeSavedTheme(next)
  applyResolvedTheme(resolveTheme(next), { onUpdate: commitStoreUpdate })
}

/**
 * Holds the chosen theme preference and active light/dark scheme using SSR-safe external store snapshots, saves
 * changes to localStorage, follows OS changes live on `"system"`, and syncs across browser tabs.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const theme = useSyncExternalStore(subscribeStore, getThemeSnapshot, getServerThemeSnapshot)
  const systemDark = useSyncExternalStore(subscribeStore, getSystemDarkSnapshot, getServerSystemDarkSnapshot)
  const resolvedTheme: ResolvedTheme = theme === "system" ? (systemDark ? "dark" : "light") : theme

  useEffect(() => {
    // Self-heal if <html data-theme> was missing or drifted before mount (e.g. without THEME_BOOT_SCRIPT).
    if (readDocumentTheme() !== resolvedTheme) {
      applyResolvedTheme(resolvedTheme, { animate: false })
    }
  }, [resolvedTheme])

  useEffect(() => {
    function handleStorage(event: StorageEvent) {
      if (event.key !== null && event.key !== THEME_STORAGE_KEY) return
      const next = readSavedTheme()
      applyResolvedTheme(resolveTheme(next), { animate: false, onUpdate: () => notifyStore() })
    }
    window.addEventListener("storage", handleStorage)
    return () => window.removeEventListener("storage", handleStorage)
  }, [])

  useEffect(() => {
    if (theme !== "system") return
    const query = window.matchMedia(PREFERS_DARK_QUERY)
    function handleSystemChange() {
      applyResolvedTheme(query.matches ? "dark" : "light", { onUpdate: commitStoreUpdate })
    }
    query.addEventListener("change", handleSystemChange)
    return () => query.removeEventListener("change", handleSystemChange)
  }, [theme])

  const value = useMemo(() => ({ theme, resolvedTheme, setTheme: applyThemePreference }), [theme, resolvedTheme])

  return <ThemeContext value={value}>{children}</ThemeContext>
}

/**
 * Restores the user's chosen `data-theme` right after DesignSystemProvider's unmount cleanup runs, so navigating from
 * a client route (e.g. `/sign-in`) to a server-rendered public route never reverts a theme change made during the
 * visit. Must render inside `<DesignSystemProvider>`.
 */
export function ThemePersistGuard() {
  useLayoutEffect(() => {
    return () => {
      const desired = resolveTheme(getThemeSnapshot())
      if (document.documentElement.getAttribute(THEME_ATTRIBUTE) !== desired) {
        document.documentElement.setAttribute(THEME_ATTRIBUTE, desired)
      }
    }
  }, [])
  return null
}
