"use client"

// Inline password reset card rendered inside FirebaseSignInWidget when the person clicks "Forgot password?".
// Confined to `features/auth/providers/firebase/`.

import { Alert, Button, Card, TextField } from "@primecoderin/fast-ui-react"
import { sendPasswordResetEmail } from "firebase/auth"
import { useTranslations } from "next-intl"
import { useState, type FormEvent } from "react"

import { CardContent } from "@/shared/components/card-parts"

import { getFirebaseAuth } from "./firebase-app"
import { firebaseErrorKey, isPlausibleEmail, type FirebaseErrorKey } from "./firebase-errors"

interface PasswordResetViewProps {
  initialEmail: string
  onBack: () => void
}

/** Sends a Firebase password reset link to the entered email address. */
export function PasswordResetView({ initialEmail, onBack }: PasswordResetViewProps) {
  const t = useTranslations("auth")
  const [email, setEmail] = useState(initialEmail)
  const [emailError, setEmailError] = useState<string | undefined>(undefined)
  const [errorKey, setErrorKey] = useState<FirebaseErrorKey | null>(null)
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const trimmed = email.trim()
    if (!isPlausibleEmail(trimmed)) return setEmailError(t("form.validation.emailRequired"))
    const auth = getFirebaseAuth()
    if (!auth || busy) return
    setEmailError(undefined)
    setErrorKey(null)
    setBusy(true)
    try {
      await sendPasswordResetEmail(auth, trimmed)
      setSentTo(trimmed)
    } catch (error) {
      setErrorKey(firebaseErrorKey(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="w-full shadow-md">
      <CardContent className="grid gap-4">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-fg">{t("form.resetTitle")}</h2>
          <p className="text-sm text-fg-secondary">{t("form.resetDescription")}</p>
        </div>
        {errorKey && <Alert tone="error" title={t(`form.errors.${errorKey}`)} />}
        {sentTo ? (
          <Alert
            tone="success"
            title={t("form.resetSentTitle")}
            description={t("form.resetSentDescription", { email: sentTo })}
          />
        ) : (
          <form onSubmit={(event) => void handleSubmit(event)} noValidate className="grid gap-4">
            <TextField
              type="email"
              size="large"
              label={t("form.emailLabel")}
              placeholder={t("form.emailPlaceholder")}
              autoComplete="email"
              value={email}
              onValueChange={setEmail}
              errorMessage={emailError}
              required
            />
            <Button type="submit" variant="primary" size="large" className="w-full" isLoading={busy}>
              {busy ? t("form.resetSending") : t("form.resetSubmit")}
            </Button>
          </form>
        )}
        <Button variant="subtle" size="small" className="w-full" onClick={onBack}>
          {t("form.backToSignIn")}
        </Button>
      </CardContent>
    </Card>
  )
}
