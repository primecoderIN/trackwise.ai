// The theme's React context: thin state holder over @primecoderin/fast-ui-react's `useLocalStorage` and
// `useColorScheme` feeding `DesignSystemProvider` (`themeMode` and `theme`). Part of shared/theme.

import { createContext, useContext } from "react"

import type { ResolvedTheme, Theme, ThemeAccent } from "./theme-constants"

export type { ResolvedTheme, Theme, ThemeAccent }

/** What useTheme gives: light/dark mode, resolved scheme, accent colour, and setters persisted via `useLocalStorage`. */
export interface ThemeContextValue {
  /** The chosen appearance mode ("system" means follow the operating system). */
  theme: Theme
  /** The active concrete scheme ("light" or "dark"). */
  resolvedTheme: ResolvedTheme
  /** Updates `themeMode` (applied by @primecoderin/fast-ui-react's `DesignSystemProvider`). */
  setTheme: (theme: Theme) => void
  /** The chosen brand accent colour (default "teal"). */
  accent: ThemeAccent
  /** Updates `accent` (applied via @primecoderin/fast-ui-react's `createTheme` on `DesignSystemProvider`). */
  setAccent: (accent: ThemeAccent) => void
}

/**
 * The theme's context: any component can read or change the theme without prop drilling. Null outside ThemeProvider,
 * which useTheme turns into a clear wiring error.
 */
export const ThemeContext = createContext<ThemeContextValue | null>(null)

/** The current theme, resolved scheme, accent colour, and setters. Throws if used outside <ThemeProvider>. */
export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext)
  if (!context) throw new Error("useTheme must be used inside <ThemeProvider>")
  return context
}
