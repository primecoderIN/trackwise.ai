"use client"

// Firebase Auth sign-in widget: Email + Password sign-in, inline password reset, and Google popup sign-in.
// Implements `SignInWidget` behind `AuthWidgetProps`; confined to `features/auth/providers/firebase/`.

import { Alert, Button, Card, TextField } from "@primecoderin/fast-ui-react"
import { signInWithEmailAndPassword } from "firebase/auth"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { useState, type FormEvent } from "react"

import { CardContent } from "@/shared/components/card-parts"
import { useLanguage } from "@/shared/i18n"

import type { AuthWidgetProps } from "../../provider-contract"
import { signUpPath } from "../../sign-in-urls"
import { broadcastSessionChange } from "../../use-session-sync"
import { getFirebaseAuth } from "./firebase-app"
import { firebaseErrorKey, isPlausibleEmail, type FirebaseErrorKey } from "./firebase-errors"
import { GoogleSignInButton } from "./google-button"
import { PasswordResetView } from "./password-reset-view"
import { useFirebaseRedirectError } from "./redirect-error"

/** Firebase-powered sign-in widget supporting Email + Password, password reset, and Google sign-in. */
export function FirebaseSignInWidget({ returnTo }: AuthWidgetProps) {
  const t = useTranslations("auth")
  const { language } = useLanguage()
  const [mode, setMode] = useState<"signIn" | "reset">("signIn")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({})
  const { redirectError, clearRedirectError } = useFirebaseRedirectError()
  const [errorKey, setErrorKey] = useState<FirebaseErrorKey | null>(null)
  const [busy, setBusy] = useState(false)
  const activeError = errorKey ?? redirectError

  if (mode === "reset") return <PasswordResetView initialEmail={email} onBack={() => setMode("signIn")} />

  function clearErrors() {
    setErrorKey(null)
    clearRedirectError()
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const nextErrors = {
      email: isPlausibleEmail(email) ? undefined : t("form.validation.emailRequired"),
      password: password ? undefined : t("form.validation.passwordRequired"),
    }
    setFieldErrors(nextErrors)
    const auth = getFirebaseAuth()
    if (nextErrors.email || nextErrors.password || !auth || busy) return
    clearErrors()
    setBusy(true)
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password)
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
          <TextField
            type="password"
            size="large"
            label={t("form.passwordLabel")}
            placeholder={t("form.passwordPlaceholder")}
            autoComplete="current-password"
            value={password}
            onValueChange={setPassword}
            errorMessage={fieldErrors.password}
            passwordToggleLabels={{ show: t("form.showPassword"), hide: t("form.hidePassword") }}
            required
          />
          <div className="flex justify-end">
            <Button variant="subtle" size="small" onClick={() => setMode("reset")}>
              {t("form.forgotPassword")}
            </Button>
          </div>
          <Button type="submit" variant="primary" size="large" className="w-full" isLoading={busy}>
            {busy ? t("form.signingIn") : t("form.signInSubmit")}
          </Button>
        </form>
        <p className="text-center text-xs text-fg-secondary">
          {t("form.noAccount")}{" "}
          <Link href={signUpPath(returnTo, language)} className="font-medium text-primary hover:underline">
            {t("form.createOne")}
          </Link>
        </p>
      </CardContent>
    </Card>
  )
}
