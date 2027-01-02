"use client"

// Step sections for the first-run welcome stepper: language, default & locked display currency, timezone, optional
// budget prefixed with the chosen display currency, starter prompts, and explicit Terms & Privacy consent.

import {
  Button,
  ButtonGroup,
  CardChoice,
  CheckboxBox,
  TextField,
  type CardChoiceOption,
} from "@primecoderin/fast-ui-react"
import { Lock, Sparkles } from "lucide-react"
import Link from "next/link"
import { useTranslations } from "next-intl"

import { ACCOUNT } from "@/shared/api/contracts.gen"
import { CurrencySelect } from "@/shared/components/currency-select"
import { LabeledField } from "@/shared/components/labeled-field"
import { TimezonePicker } from "@/shared/components/timezone-picker"
import { localizedPath, ROUTES } from "@/shared/config/routes"
import { LANGUAGE_CODES, LANGUAGES, type Language } from "@/shared/i18n"
import { formatCurrencyLabel, type SupportedCurrency } from "@/shared/lib/currencies"
import { useFormatters } from "@/shared/lib/use-formatters"

/** Step 1A: pick the app's initial UI and account language. */
export function WelcomeLanguageStep({
  selected,
  disabled,
  onSelect,
}: {
  selected: Language
  disabled: boolean
  onSelect: (code: Language) => void
}) {
  const t = useTranslations("app")
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-sm font-semibold text-fg">{t("welcome.stepLanguage")}</legend>
      <ButtonGroup aria-label={t("welcome.stepLanguage")}>
        {LANGUAGE_CODES.map((code) => (
          <Button
            key={code}
            variant={selected === code ? "primary" : "secondary"}
            size="small"
            lang={code}
            aria-pressed={selected === code}
            disabled={disabled}
            onClick={() => onSelect(code)}
          >
            {LANGUAGES[code].name}
          </Button>
        ))}
      </ButtonGroup>
    </fieldset>
  )
}

/** Step 1B: pick default currency, optional separate locked display currency, and searchable IANA timezone. */
export function WelcomeRegionStep({
  currency,
  displayCurrency,
  separateDisplayCurrency,
  displayCurrencyLocked,
  timezone,
  disabled,
  onCurrencyChange,
  onDisplayCurrencyChange,
  onSeparateToggle,
  onTimezoneChange,
}: {
  currency: SupportedCurrency
  displayCurrency: SupportedCurrency
  separateDisplayCurrency: boolean
  displayCurrencyLocked: boolean
  timezone: string
  disabled: boolean
  onCurrencyChange: (next: SupportedCurrency) => void
  onDisplayCurrencyChange: (next: SupportedCurrency) => void
  onSeparateToggle: (next: boolean) => void
  onTimezoneChange: (next: string) => void
}) {
  const t = useTranslations("app")
  const { locale } = useFormatters()
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="text-sm font-semibold text-fg">{t("welcome.stepRegion")}</legend>
      <div className="grid gap-3.5 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <LabeledField id="welcome-currency" label={t("welcome.currencyLabel")}>
            <CurrencySelect
              id="welcome-currency"
              value={currency}
              onChange={onCurrencyChange}
              disabled={disabled}
              ariaLabel={t("welcome.currencyLabel")}
            />
          </LabeledField>
          <p className="text-xs leading-relaxed text-fg-secondary">{t("welcome.currencyHint", { displayCurrency })}</p>
        </div>

        <div className="flex flex-col gap-1.5">
          <LabeledField id="welcome-timezone" label={t("welcome.timezoneLabel")}>
            <TimezonePicker
              id="welcome-timezone"
              value={timezone}
              onChange={onTimezoneChange}
              disabled={disabled}
              ariaLabel={t("welcome.timezoneLabel")}
            />
          </LabeledField>
          <p className="text-xs leading-relaxed text-fg-secondary">{t("welcome.timezoneHint")}</p>
        </div>
      </div>

      {displayCurrencyLocked ? (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-line bg-subtle px-3 py-2 text-xs">
          <span className="inline-flex items-center gap-1.5 text-fg-secondary">
            <Lock className="size-3.5" aria-hidden="true" />
            {t("welcome.displayCurrencyLabel")}
          </span>
          <span className="font-semibold text-fg">{formatCurrencyLabel(displayCurrency, locale)}</span>
        </div>
      ) : (
        <div className="flex flex-col gap-2 rounded-lg border border-line bg-subtle p-3">
          <div className="flex items-start gap-2.5">
            <div className="mt-0.5">
              <CheckboxBox
                checked={separateDisplayCurrency}
                onCheckedChange={onSeparateToggle}
                disabled={disabled}
                aria-labelledby="welcome-separate-display-label"
              />
            </div>
            <div className="grid gap-0.5">
              <span id="welcome-separate-display-label" className="text-xs font-medium text-fg">
                {t("welcome.separateDisplayCurrency")}
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] text-fg-secondary">
                <Lock className="size-3 shrink-0" aria-hidden="true" />
                {t("welcome.displayCurrencyPermanentNote", { currency: displayCurrency })}
              </span>
            </div>
          </div>
          {separateDisplayCurrency && (
            <LabeledField id="welcome-display-currency" label={t("welcome.displayCurrencyLabel")}>
              <CurrencySelect
                id="welcome-display-currency"
                value={displayCurrency}
                onChange={onDisplayCurrencyChange}
                disabled={disabled}
                ariaLabel={t("welcome.displayCurrencyLabel")}
              />
            </LabeledField>
          )}
        </div>
      )}
    </fieldset>
  )
}

/** Step 2A: optional monthly budget (in chosen `displayCurrency`) and starter assistant prompts. */
export function WelcomeExtrasSteps({
  displayCurrency,
  budgetLimit,
  prompts,
  selectedPromptIndex,
  onBudgetChange,
  onSelectPrompt,
}: {
  displayCurrency: SupportedCurrency
  budgetLimit: string
  prompts: readonly string[]
  selectedPromptIndex: number | null
  onBudgetChange: (next: string) => void
  onSelectPrompt: (index: number | null) => void
}) {
  const t = useTranslations("app")
  return (
    <>
      <TextField
        id="welcome-budget"
        label={t("welcome.stepBudget", { currency: displayCurrency })}
        hint={t("welcome.budgetHint")}
        inputMode="decimal"
        placeholder={t("welcome.budgetPlaceholder")}
        value={budgetLimit}
        onValueChange={onBudgetChange}
        contentBefore={<span className="text-xs font-semibold text-fg-secondary">{displayCurrency}</span>}
        size="small"
      />

      <div className="flex flex-col gap-2">
        <div>
          <p id="welcome-assistant-label" className="text-sm font-semibold text-fg">
            {t("welcome.stepAssistant")}
          </p>
          <p className="text-xs text-fg-secondary">{t("welcome.assistantHint")}</p>
        </div>
        <CardChoice
          multiple
          aria-labelledby="welcome-assistant-label"
          value={selectedPromptIndex !== null ? [String(selectedPromptIndex)] : []}
          onValueChange={(next) => {
            if (next.length === 0) {
              onSelectPrompt(null)
              return
            }
            const chosen = Number(next[next.length - 1])
            onSelectPrompt(Number.isFinite(chosen) ? chosen : null)
          }}
          options={
            prompts.map((prompt, index) => ({
              value: String(index),
              title: `“${prompt}”`,
              icon: <Sparkles className="size-3.5 text-primary-text" aria-hidden="true" />,
            })) satisfies CardChoiceOption[]
          }
        />
      </div>
    </>
  )
}

/** Step 2B: explicit legal consent checkbox linking to Terms of Service and Privacy Policy. */
export function WelcomeTermsConsent({
  language,
  accepted,
  onChange,
}: {
  language: Language
  accepted: boolean
  onChange: (next: boolean) => void
}) {
  const t = useTranslations("app")
  return (
    <div className="flex items-start gap-2.5 rounded-lg border border-line bg-subtle p-3.5">
      <div className="mt-0.5">
        <CheckboxBox checked={accepted} onCheckedChange={onChange} aria-labelledby="welcome-terms-label" />
      </div>
      <div className="grid gap-1.5 leading-none">
        <span id="welcome-terms-label" className="text-xs leading-snug font-medium text-fg">
          {t("welcome.termsLabel", { version: ACCOUNT.currentTermsVersion })}
        </span>
        <div className="flex gap-3 text-xs text-fg-secondary">
          <Link href={localizedPath(ROUTES.terms, language)} className="underline underline-offset-2 hover:text-fg">
            {t("welcome.viewTerms")}
          </Link>
          <Link href={localizedPath(ROUTES.privacy, language)} className="underline underline-offset-2 hover:text-fg">
            {t("welcome.viewPrivacy")}
          </Link>
        </div>
      </div>
    </div>
  )
}
