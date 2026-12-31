"use client"

// Localized PasswordField strength labels and policy rules shared by FirebaseSignUpWidget and PasswordUpdateForm.
// Contains no Firebase SDK imports so scan 8 stays strictly scoped to adapter entry files.

import type { PasswordFieldLabels, PasswordRule } from "@primecoderin/fast-ui-react"
import { useTranslations } from "next-intl"
import { useMemo } from "react"

import { MIN_PASSWORD_LENGTH } from "./firebase-app"

/** Returns localized `PasswordField` labels and 4-rule strength checklist matching Firebase's password requirements. */
export function usePasswordFieldConfig(): { rules: readonly PasswordRule[]; labels: PasswordFieldLabels } {
  const t = useTranslations("auth")

  const rules = useMemo<readonly PasswordRule[]>(
    () => [
      { id: "length", label: t("form.passwordStrength.ruleLength"), test: (v) => v.length >= MIN_PASSWORD_LENGTH },
      { id: "upper", label: t("form.passwordStrength.ruleUpper"), test: (v) => /[A-Z]/.test(v) },
      { id: "number", label: t("form.passwordStrength.ruleNumber"), test: (v) => /\d/.test(v) },
      { id: "symbol", label: t("form.passwordStrength.ruleSymbol"), test: (v) => /[^A-Za-z0-9]/.test(v) },
    ],
    [t],
  )

  const labels = useMemo<PasswordFieldLabels>(
    () => ({
      showPassword: t("form.showPassword"),
      hidePassword: t("form.hidePassword"),
      strengthLevels: {
        weak: t("form.passwordStrength.weak"),
        fair: t("form.passwordStrength.fair"),
        good: t("form.passwordStrength.good"),
        strong: t("form.passwordStrength.strong"),
      },
    }),
    [t],
  )

  return { rules, labels }
}
