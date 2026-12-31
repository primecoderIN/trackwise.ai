"use client"

// Firebase Auth sign-up widget: Email + Password registration (with optional display name) and Google popup sign-up.
// Implements `SignUpWidget` behind `AuthWidgetProps`; confined to `features/auth/providers/firebase/`.

import { Alert, Button, Card, PasswordField, TextField } from "@primecoderin/fast-ui-react"
import { useQueryClient } from "@tanstack/react-query"
import { createUserWithEmailAndPassword, updateProfile } from "firebase/auth"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { useState, type FormEvent } from "react"

import { CardContent } from "@/shared/components/card-parts"
import { useLanguage } from "@/shared/i18n"

import type { AuthWidgetProps } from "../../provider-contract"
import { authKeys } from "../../queries"
import { signInPath } from "../../sign-in-urls"
import { broadcastSessionChange } from "../../use-session-sync"
import { getFirebaseAuth, MIN_PASSWORD_LENGTH } from "./firebase-app"
import { firebaseErrorKey, isPlausibleEmail, type FirebaseErrorKey } from "./firebase-errors"
import { GoogleSignInButton } from "./google-button"
import { usePasswordFieldConfig } from "./password-config"
import { useFirebaseRedirectError } from "./redirect-error"

const MAX_NAME_LENGTH = 100

/** Firebase-powered sign-up widget supporting Email + Password registration and Google sign-up. */
export function FirebaseSignUpWidget({ returnTo }: AuthWidgetProps) {
  const t = useTranslations("auth")
  const { language } = useLanguage()
  const queryClient = useQueryClient()
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({})
  const { redirectError, clearRedirectError } = useFirebaseRedirectError()
  const passwordConfig = usePasswordFieldConfig()
  const [errorKey, setErrorKey] = useState<FirebaseErrorKey | null>(null)
  const [busy, setBusy] = useState(false)
  const activeError = errorKey ?? redirectError

  function clearErrors() {
    setErrorKey(null)
    clearRedirectError()
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const nextErrors = {
      email: isPlausibleEmail(email) ? undefined : t("form.validation.emailRequired"),
      password: !password
        ? t("form.validation.passwordRequired")
        : password.length < MIN_PASSWORD_LENGTH
          ? t("form.validation.passwordTooShort")
          : undefined,
    }
    setFieldErrors(nextErrors)
    const auth = getFirebaseAuth()
    if (nextErrors.email || nextErrors.password || !auth || busy) return
    clearErrors()
    setBusy(true)
    try {
      const credential = await createUserWithEmailAndPassword(auth, email.trim(), password)
      const displayName = name.trim()
      if (displayName) {
        await updateProfile(credential.user, { displayName })
        await credential.user.getIdToken(true)
        void queryClient.invalidateQueries({ queryKey: authKeys.user })
      }
      broadcastSessionChange()
    } catch (error) {
      setErrorKey(firebaseErrorKey(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="w-full shadow-md">
      <CardContent className="grid gap-4">
        <GoogleSignInButton disabled={busy} onStart={clearErrors} onError={setErrorKey} />
        {activeError && <Alert tone="error" title={t(`form.errors.${activeError}`)} />}
        <form onSubmit={(event) => void handleSubmit(event)} noValidate className="grid gap-4">
          <TextField
            size="large"
            label={t("form.nameLabel")}
            placeholder={t("form.namePlaceholder")}
            autoComplete="name"
            maxLength={MAX_NAME_LENGTH}
            value={name}
            onValueChange={setName}
          />
          <TextField
            type="email"
            size="large"
            label={t("form.emailLabel")}
            placeholder={t("form.emailPlaceholder")}
            autoComplete="email"
            value={email}
            onValueChange={setEmail}
            errorMessage={fieldErrors.email}
            required
          />
          <PasswordField
            size="large"
            label={t("form.passwordLabel")}
            placeholder={t("form.newPasswordPlaceholder")}
            hint={t("form.passwordHint")}
            autoComplete="new-password"
            value={password}
            onValueChange={setPassword}
            errorMessage={fieldErrors.password}
            rules={passwordConfig.rules}
            labels={passwordConfig.labels}
            required
          />
          <Button type="submit" variant="primary" size="large" className="w-full" isLoading={busy}>
            {busy ? t("form.signingUp") : t("form.signUpSubmit")}
          </Button>
        </form>
        <p className="text-center text-xs text-fg-secondary">
          {t("form.haveAccount")}{" "}
          <Link href={signInPath(returnTo ?? "", language)} className="font-medium text-primary hover:underline">
            {t("form.signInLink")}
          </Link>
        </p>
      </CardContent>
    </Card>
  )
}
