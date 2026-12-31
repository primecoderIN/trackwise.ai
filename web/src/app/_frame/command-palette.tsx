"use client"

// The command palette (Ctrl/⌘ + K): jump to any page, start a new expense, toggle the assistant, switch theme, or
// switch language. Built on @primecoderin/fast-ui-react's CommandPalette. Part of app/_frame/.

import { CommandPalette as FastCommandPalette, type CommandGroup, useAppToast } from "@primecoderin/fast-ui-react"
import { useHotkeys } from "@primecoderin/fast-ui-react/hooks"
import { Eye, EyeOff, Globe, Plus, Sparkles, SunMoon } from "lucide-react"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { useMemo } from "react"

import { useUpdatePreferences } from "@/features/account"
import { ROUTES } from "@/shared/config/routes"
import { LANGUAGE_CODES, LANGUAGES, useLanguage } from "@/shared/i18n"
import { notifyNavigationStart } from "@/shared/lib/navigation-progress"
import { useMessageOf } from "@/shared/lib/use-message-of"
import { usePrivacyMode } from "@/shared/privacy"
import { useTheme } from "@/shared/theme"

import { PAGES } from "./pages"

interface CommandPaletteProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onToggleChat: () => void
}

/** The Ctrl/⌘+K command palette dialog: keyboard-navigable list of pages and quick actions. */
export function CommandPalette({ open, onOpenChange, onToggleChat }: CommandPaletteProps) {
  const t = useTranslations("app")
  const tCommon = useTranslations("common")
  const toast = useAppToast()
  const router = useRouter()
  const { resolvedTheme, setTheme } = useTheme()
  const { hidden: balancesHidden, toggle: togglePrivacy } = usePrivacyMode()
  const { language, setLanguage } = useLanguage()
  const updatePreferences = useUpdatePreferences()
  const messageOf = useMessageOf()

  useHotkeys([["mod+k", () => onOpenChange(!open), { enableOnEditable: true }]])

  const groups = useMemo<CommandGroup[]>(() => {
    const otherLanguages = LANGUAGE_CODES.filter((code) => code !== language)
    return [
      {
        id: "pages",
        label: t("palette.pagesGroup"),
        items: PAGES.map((page) => ({
          id: `page-${page.name}`,
          label: t(`pages.${page.name}`),
          icon: <page.icon />,
          onSelect: () => {
            notifyNavigationStart()
            router.push(page.path)
          },
        })),
      },
      {
        id: "actions",
        label: t("palette.actionsGroup"),
        items: [
          {
            id: "action-new-expense",
            label: t("palette.newExpense"),
            icon: <Plus />,
            onSelect: () => {
              notifyNavigationStart()
              router.push(`${ROUTES.expenses}?add=1`)
            },
          },
          {
            id: "action-open-assistant",
            label: t("palette.openAssistant"),
            icon: <Sparkles />,
            onSelect: onToggleChat,
          },
          {
            id: "action-toggle-theme",
            label: t("palette.toggleTheme"),
            icon: <SunMoon />,
            onSelect: () => {
              setTheme(resolvedTheme === "dark" ? "light" : "dark")
            },
          },
          {
            id: "action-toggle-privacy",
            label: t("palette.togglePrivacy"),
            icon: balancesHidden ? <Eye /> : <EyeOff />,
            onSelect: togglePrivacy,
          },
          ...otherLanguages.map((code) => ({
            id: `action-lang-${code}`,
            label: t("palette.switchLanguage", { language: LANGUAGES[code].name }),
            icon: <Globe />,
            onSelect: () => {
              setLanguage(code)
                .then(() =>
                  updatePreferences.mutate(
                    { preferred_language: code },
                    { onError: (error) => toast.error(messageOf(error)) },
                  ),
                )
                .catch(() => toast.error(tCommon("language.loadFailed", { language: LANGUAGES[code].name })))
            },
          })),
        ],
      },
    ]
  }, [
    t,
    tCommon,
    toast,
    router,
    onToggleChat,
    resolvedTheme,
    setTheme,
    balancesHidden,
    togglePrivacy,
    language,
    setLanguage,
    updatePreferences,
    messageOf,
  ])

  return (
    <FastCommandPalette
      open={open}
      onOpenChange={onOpenChange}
      groups={groups}
      labels={{
        title: t("palette.title"),
        placeholder: t("palette.placeholder"),
        noResults: t("palette.empty"),
      }}
    />
  )
}
