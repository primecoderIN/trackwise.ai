"use client"

// The theme menu in the sidebar footer and sign-in screen: an icon-only sun/moon button that opens Light / Dark /
// System. Part of shared/theme. Used by app/_frame/app-sidebar.tsx and features/auth/components/sign-in-page.tsx.

import { Button, Menu, MenuRadioGroup, MenuRadioItem } from "@primecoderin/fast-ui-react"
import { Monitor, Moon, Sun, type LucideIcon } from "lucide-react"
import { useTranslations } from "next-intl"

import { isTheme } from "./apply-theme"
import { useTheme, type Theme } from "./theme-context"
import { ThemeIcon } from "./theme-icon"

const CHOICES: { theme: Theme; icon: LucideIcon }[] = [
  { theme: "light", icon: Sun },
  { theme: "dark", icon: Moon },
  { theme: "system", icon: Monitor },
]

/**
 * The theme menu: Light, Dark, or System (follow the operating system). ThemeProvider persists the choice and applies
 * `data-theme` smoothly through `applyResolvedTheme`.
 */
export function ModeToggle() {
  const { theme: current, setTheme } = useTheme()
  const t = useTranslations("common")

  return (
    <Menu
      align="end"
      trigger={<Button variant="icon" size="small" icon={<ThemeIcon />} aria-label={t("theme.change")} />}
    >
      <MenuRadioGroup
        aria-label={t("theme.change")}
        value={current}
        onValueChange={(next) => {
          if (isTheme(next)) setTheme(next)
        }}
      >
        {CHOICES.map(({ theme, icon: Icon }) => (
          <MenuRadioItem key={theme} value={theme}>
            <span className="inline-flex items-center gap-2">
              <Icon className="size-4" aria-hidden="true" />
              {t(`theme.${theme}`)}
            </span>
          </MenuRadioItem>
        ))}
      </MenuRadioGroup>
    </Menu>
  )
}
