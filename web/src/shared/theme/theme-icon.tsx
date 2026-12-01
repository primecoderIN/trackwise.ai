"use client"

// Shared sun/moon glyph pair for theme toggle buttons, switched strictly by CSS `data-theme="dark"` so SSR never
// flashes the wrong icon and icon swaps stay locked to the page's unified View Transition. Part of shared/theme.
// Used by ModeToggle (signed-in workspace & sign-in) and PublicThemeToggle (public pages).

import { Moon, Sun } from "lucide-react"

/** Sun (light mode) and Moon (dark mode) icon pair sized for an icon-only small Button. */
export function ThemeIcon() {
  return (
    <span className="relative inline-flex size-4 items-center justify-center" aria-hidden="true">
      <Sun className="scale-100 rotate-0 dark:scale-0 dark:-rotate-90" />
      <Moon className="absolute scale-0 rotate-90 dark:scale-100 dark:rotate-0" />
    </span>
  )
}
