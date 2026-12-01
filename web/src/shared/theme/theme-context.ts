// The theme's React context: the preference and resolved colour scheme it holds, and useTheme to read or change them.
// Part of shared/theme. Used by ThemeProvider (which fills it), ModeToggle, CommandPalette, PreferencesCard, and
// DesignSystemBridge (app/_shell/providers.tsx).

import { createContext, useContext } from "react"

import type { ResolvedTheme } from "./apply-theme"
import type { Theme } from "./theme-constants"

export type { ResolvedTheme, Theme }

/** What useTheme gives: the chosen preference, the active light/dark scheme, and a way to change (and save) it. */
export interface ThemeContextValue {
  /** The chosen preference ("system" means follow the operating system). */
  theme: Theme
  /** The active concrete scheme ("light" or "dark"). */
  resolvedTheme: ResolvedTheme
  /** Applies a theme smoothly and saves it for the next visit. */
  setTheme: (theme: Theme) => void
}

/**
 * The theme's context: any component can read or change the theme without prop drilling. Null outside ThemeProvider,
 * which useTheme turns into a clear wiring error.
 */
export const ThemeContext = createContext<ThemeContextValue | null>(null)

/** The current theme, resolved scheme, and setTheme. Throws if used outside <ThemeProvider>. */
export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext)
  if (!context) throw new Error("useTheme must be used inside <ThemeProvider>")
  return context
}
