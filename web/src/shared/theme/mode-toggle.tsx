"use client"

// The theme & colour switcher menu in the sidebar footer, sign-in shell, and public header: an icon-only sun/moon
// button that opens Light / Dark / System plus 6 curated standard accent colours. Part of shared/theme.

import { Button, Menu, MenuGroup, MenuRadioGroup, MenuRadioItem, MenuSeparator } from "@primecoderin/fast-ui-react"
import { Monitor, Moon, Sun, type LucideIcon } from "lucide-react"
import { useTranslations } from "next-intl"

import { ACCENT_PALETTES, ACCENTS, isAccent, isTheme, type Theme, type ThemeAccent } from "./theme-constants"
import { useTheme } from "./theme-context"
import { ThemeIcon } from "./theme-icon"

const MODE_CHOICES: { theme: Theme; icon: LucideIcon }[] = [
  { theme: "light", icon: Sun },
  { theme: "dark", icon: Moon },
  { theme: "system", icon: Monitor },
]

interface ThemeSwitcherMenuProps {
  theme: Theme
  accent: ThemeAccent
  onThemeChange: (next: Theme) => void
  onAccentChange: (next: ThemeAccent) => void
}

/** Controlled appearance + 6-colour switcher menu shared by signed-in routes (ModeToggle) and public pages. */
export function ThemeSwitcherMenu({ theme, accent, onThemeChange, onAccentChange }: ThemeSwitcherMenuProps) {
  const t = useTranslations("common")

  return (
    <Menu
      align="end"
      trigger={<Button variant="icon" size="small" icon={<ThemeIcon />} aria-label={t("theme.change")} />}
    >
      <MenuGroup label={t("theme.mode")}>
        <MenuRadioGroup
          aria-label={t("theme.mode")}
          value={theme}
          onValueChange={(next) => {
            if (isTheme(next)) onThemeChange(next)
          }}
        >
          {MODE_CHOICES.map(({ theme: choice, icon: Icon }) => (
            <MenuRadioItem key={choice} value={choice}>
              <span className="inline-flex items-center gap-2">
                <Icon className="size-4" aria-hidden="true" />
                {t(`theme.${choice}`)}
              </span>
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
      </MenuGroup>

      <MenuSeparator />

      <MenuGroup label={t("theme.color")}>
        <MenuRadioGroup
          aria-label={t("theme.color")}
          value={accent}
          onValueChange={(next) => {
            if (isAccent(next)) onAccentChange(next)
          }}
        >
          {ACCENTS.map((choice) => (
            <MenuRadioItem key={choice} value={choice}>
              <span className="inline-flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="size-3.5 shrink-0 rounded-full ring-1 ring-black/15 dark:ring-white/25"
                  style={{ backgroundColor: ACCENT_PALETTES[choice].primary }}
                />
                {t(`theme.colors.${choice}`)}
              </span>
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
      </MenuGroup>
    </Menu>
  )
}

/**
 * The theme menu connected to ThemeProvider: Light, Dark, or System plus 6 standard theme colours. ThemeProvider
 * persists choices, updates CSS tokens smoothly, and syncs the live browser tab favicon.
 */
export function ModeToggle() {
  const { theme, setTheme, accent, setAccent } = useTheme()
  return <ThemeSwitcherMenu theme={theme} accent={accent} onThemeChange={setTheme} onAccentChange={setAccent} />
}
