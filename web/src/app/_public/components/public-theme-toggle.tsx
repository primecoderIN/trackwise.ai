"use client"

// Lightweight standalone light/dark toggle for server-rendered public pages (which render outside ThemeProvider).
// Uses the same applyResolvedTheme transition helper, localStorage key, and ThemeIcon as the signed-in workspace.

import { Button } from "@primecoderin/fast-ui-react"
import { useTranslations } from "next-intl"

import { applyResolvedTheme, readDocumentTheme, writeSavedTheme } from "@/shared/theme/apply-theme"
import { ThemeIcon } from "@/shared/theme/theme-icon"

/** Toggles light and dark mode smoothly on public pages and persists the choice for the signed-in workspace too. */
export function PublicThemeToggle() {
  const t = useTranslations("common")

  function toggleTheme() {
    const next = readDocumentTheme() === "dark" ? "light" : "dark"
    writeSavedTheme(next)
    applyResolvedTheme(next)
  }

  return (
    <Button variant="icon" size="small" icon={<ThemeIcon />} onClick={toggleTheme} aria-label={t("theme.change")} />
  )
}
