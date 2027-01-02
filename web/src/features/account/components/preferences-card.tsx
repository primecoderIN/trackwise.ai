// The Settings page's Preferences section: account-synced language, default currency, and timezone, plus
// browser-local theme selection. Part of the account feature (components/). Used by settings-page.tsx.

import { Button, Card } from "@primecoderin/fast-ui-react"
import { useHydrated } from "@primecoderin/fast-ui-react/hooks"
import { CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/card-parts"
import { toast } from "@/shared/lib/toast"
import { Lock, Monitor, Moon, Sun, type LucideIcon } from "lucide-react"
import { useTranslations } from "next-intl"
import { useMemo } from "react"

import { useSignedInUser } from "@/features/auth"
import { DEFAULT_TIMEZONE, DEFAULT_USER_CURRENCY } from "@/shared/api/contracts.gen"
import { CurrencySelect } from "@/shared/components/currency-select"
import { TimezonePicker } from "@/shared/components/timezone-picker"
import { isLanguage, LANGUAGE_CODES, LANGUAGES, useLanguage } from "@/shared/i18n"
import { formatCurrencyLabel, isSupportedCurrency, type SupportedCurrency } from "@/shared/lib/currencies"
import { detectBrowserTimezone } from "@/shared/lib/timezones"
import { useFormatters } from "@/shared/lib/use-formatters"
import { useMessageOf } from "@/shared/lib/use-message-of"
import { ACCENT_PALETTES, ACCENTS, useTheme, type Theme, type ThemeAccent } from "@/shared/theme"

import { useUpdatePreferences } from "../queries"

const THEME_CHOICES: { theme: Theme; icon: LucideIcon }[] = [
  { theme: "light", icon: Sun },
  { theme: "dark", icon: Moon },
  { theme: "system", icon: Monitor },
]

function CurrencyAndTimezoneFields({
  currency,
  displayCurrency,
  timezone,
  browserZone,
  disabled,
  onCurrencyChange,
  onTimezoneChange,
}: {
  currency: string
  displayCurrency: string
  timezone: string
  browserZone: string | null
  disabled: boolean
  onCurrencyChange: (next: SupportedCurrency) => void
  onTimezoneChange: (next: string) => void
}) {
  const t = useTranslations("account")
  const { locale } = useFormatters()
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-2">
        <label htmlFor="pref-currency" className="text-sm font-medium text-fg">
          {t("preferences.currencyTitle")}
        </label>
        <p className="text-xs text-muted-foreground">{t("preferences.currencyDescription", { displayCurrency })}</p>
        <div className="pt-1">
          <CurrencySelect
            id="pref-currency"
            value={currency}
            onChange={onCurrencyChange}
            disabled={disabled}
            ariaLabel={t("preferences.currencyTitle")}
          />
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-2">
        <span id="pref-display-currency" className="inline-flex items-center gap-1.5 text-sm font-medium text-fg">
          {t("preferences.displayCurrencyTitle")}
          <Lock className="size-3.5 text-muted-foreground" aria-hidden="true" />
        </span>
        <p className="text-xs text-muted-foreground">{t("preferences.displayCurrencyDescription")}</p>
        <div className="pt-1">
          <div
            aria-labelledby="pref-display-currency"
            className="flex h-9 w-full items-center justify-between gap-2 rounded-md border border-border bg-muted/40 px-3 text-sm text-fg"
          >
            <span className="truncate font-medium">{formatCurrencyLabel(displayCurrency, locale)}</span>
            <span className="shrink-0 text-xs text-muted-foreground">{t("preferences.displayCurrencyLocked")}</span>
          </div>
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-2 md:col-span-2">
        <label htmlFor="pref-timezone" className="text-sm font-medium text-fg">
          {t("preferences.timezoneTitle")}
        </label>
        <p className="text-xs text-muted-foreground">{t("preferences.timezoneDescription")}</p>
        <div className="flex flex-col items-start gap-1.5 pt-1">
          <TimezonePicker
            id="pref-timezone"
            value={timezone}
            onChange={onTimezoneChange}
            disabled={disabled}
            ariaLabel={t("preferences.timezoneTitle")}
          />
          {browserZone && browserZone !== timezone && (
            <Button
              type="button"
              variant="tertiary"
              size="small"
              className="h-auto p-0 text-xs"
              disabled={disabled}
              onClick={() => onTimezoneChange(browserZone)}
            >
              {t("preferences.useBrowserTimezone", { zone: browserZone })}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}

function ThemePreferencesFields({
  theme,
  accent,
  onThemeChange,
  onAccentChange,
}: {
  theme: Theme
  accent: ThemeAccent
  onThemeChange: (next: Theme) => void
  onAccentChange: (next: ThemeAccent) => void
}) {
  const t = useTranslations("account")
  const tCommon = useTranslations("common")

  return (
    <div className="flex flex-col gap-6">
      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium">{t("preferences.themeTitle")}</legend>
        <p className="text-xs text-muted-foreground">{t("preferences.themeDescription")}</p>
        <div className="flex flex-wrap gap-2 pt-1">
          {THEME_CHOICES.map(({ theme: choice, icon: Icon }) => (
            <Button
              key={choice}
              variant={theme === choice ? "primary" : "secondary"}
              size="small"
              aria-pressed={theme === choice}
              onClick={() => onThemeChange(choice)}
            >
              <Icon className="size-4" />
              {tCommon(`theme.${choice}`)}
            </Button>
          ))}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium">{t("preferences.themeColorTitle")}</legend>
        <p className="text-xs text-muted-foreground">{t("preferences.themeColorDescription")}</p>
        <div className="flex flex-wrap gap-2 pt-1">
          {ACCENTS.map((choice) => (
            <Button
              key={choice}
              variant={accent === choice ? "primary" : "secondary"}
              size="small"
              aria-pressed={accent === choice}
              onClick={() => onAccentChange(choice)}
            >
              <span
                aria-hidden="true"
                className="size-3.5 shrink-0 rounded-full ring-1 ring-black/20 dark:ring-white/25"
                style={{ backgroundColor: ACCENT_PALETTES[choice].primary }}
              />
              {tCommon(`theme.colors.${choice}`)}
            </Button>
          ))}
        </div>
      </fieldset>
    </div>
  )
}

/** Preferences card: choose account language, default currency, timezone, and browser theme. */
export function PreferencesCard() {
  const t = useTranslations("account")
  const tCommon = useTranslations("common")
  const messageOf = useMessageOf()
  const user = useSignedInUser().data
  const { language, setLanguage } = useLanguage()
  const { theme, setTheme, accent, setAccent } = useTheme()
  const updatePreferences = useUpdatePreferences()
  const hydrated = useHydrated()
  const browserZone = useMemo(() => (hydrated ? detectBrowserTimezone() : null), [hydrated])

  const currency = isSupportedCurrency(user?.default_currency) ? user.default_currency : DEFAULT_USER_CURRENCY
  const displayCurrency = isSupportedCurrency(user?.display_currency) ? user.display_currency : DEFAULT_USER_CURRENCY
  const timezone = user?.timezone ?? DEFAULT_TIMEZONE
  const busy = updatePreferences.isPending

  async function save(body: Parameters<typeof updatePreferences.mutateAsync>[0]) {
    try {
      await updatePreferences.mutateAsync(body)
      toast.success(t("preferences.saved"))
    } catch (error) {
      toast.error(messageOf(error))
    }
  }

  function chooseLanguage(code: string) {
    if (!isLanguage(code) || code === language) return
    setLanguage(code)
      .then(() => save({ preferred_language: code }))
      .catch(() => toast.error(tCommon("language.loadFailed", { language: LANGUAGES[code].name })))
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("preferences.title")}</CardTitle>
        <CardDescription>{t("preferences.description")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-medium">{t("preferences.languageTitle")}</legend>
          <p className="text-xs text-muted-foreground">{t("preferences.languageDescription")}</p>
          <div className="flex flex-wrap gap-2 pt-1">
            {LANGUAGE_CODES.map((code) => (
              <Button
                key={code}
                variant={language === code ? "primary" : "secondary"}
                size="small"
                lang={code}
                aria-pressed={language === code}
                disabled={busy}
                onClick={() => chooseLanguage(code)}
              >
                {LANGUAGES[code].name}
              </Button>
            ))}
          </div>
        </fieldset>

        <CurrencyAndTimezoneFields
          currency={currency}
          displayCurrency={displayCurrency}
          timezone={timezone}
          browserZone={browserZone}
          disabled={busy}
          onCurrencyChange={(next) => next !== currency && void save({ default_currency: next })}
          onTimezoneChange={(next) => next !== timezone && void save({ timezone: next })}
        />

        <ThemePreferencesFields theme={theme} accent={accent} onThemeChange={setTheme} onAccentChange={setAccent} />
      </CardContent>
    </Card>
  )
}
