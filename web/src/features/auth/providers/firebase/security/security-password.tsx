"use client"

// Password management section inside FirebaseSecurityDialog: updates an existing password after re-authentication,
// or sends a password setup email for Google-only accounts. Confined to `features/auth/providers/firebase/security/`.

import { Alert, Button, PasswordField, TextField } from "@primecoderin/fast-ui-react"
import { EmailAuthProvider, reauthenticateWithCredential, sendPasswordResetEmail, updatePassword } from "firebase/auth"
import { useTranslations } from "next-intl"
import { useState, type FormEvent } from "react"

import { getFirebaseAuth, MIN_PASSWORD_LENGTH } from "../firebase-app"
import { firebaseErrorKey, type FirebaseErrorKey } from "../firebase-errors"
import { usePasswordFieldConfig } from "../password-config"

interface SecurityPasswordSectionProps {
  hasPassword: boolean
  email: string | null
  onError: (key: FirebaseErrorKey | null) => void
}

function PasswordUpdateForm({ email, onError }: { email: string; onError: (key: FirebaseErrorKey | null) => void }) {
  const t = useTranslations("auth")
  const passwordConfig = usePasswordFieldConfig()
  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [errors, setErrors] = useState<{ current?: string; next?: string }>({})
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const nextErrors = {
      current: currentPassword ? undefined : t("form.validation.currentPasswordRequired"),
      next: newPassword.length < MIN_PASSWORD_LENGTH ? t("form.validation.passwordTooShort") : undefined,
    }
    setErrors(nextErrors)
    const user = getFirebaseAuth()?.currentUser
    if (nextErrors.current || nextErrors.next || !user || busy) return
    onError(null)
    setSaved(false)
    setBusy(true)
    try {
      await reauthenticateWithCredential(user, EmailAuthProvider.credential(email, currentPassword))
      await updatePassword(user, newPassword)
      setCurrentPassword("")
      setNewPassword("")
      setSaved(true)
    } catch (error) {
      onError(firebaseErrorKey(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={(event) => void handleSubmit(event)} noValidate className="grid gap-3">
      {saved && <Alert tone="success" title={t("form.security.passwordUpdated")} />}
      <TextField
        type="password"
        label={t("form.security.currentPassword")}
        autoComplete="current-password"
        value={currentPassword}
        onValueChange={setCurrentPassword}
        errorMessage={errors.current}
        passwordToggleLabels={{ show: t("form.showPassword"), hide: t("form.hidePassword") }}
        required
      />
      <PasswordField
        label={t("form.security.newPassword")}
        hint={t("form.passwordHint")}
        autoComplete="new-password"
        value={newPassword}
        onValueChange={setNewPassword}
        errorMessage={errors.next}
        rules={passwordConfig.rules}
        labels={passwordConfig.labels}
        required
      />
      <Button type="submit" variant="secondary" size="small" isLoading={busy}>
        {busy ? t("form.security.updatingPassword") : t("form.security.updatePassword")}
      </Button>
    </form>
  )
}

/** Lets password users change their password and Google-only users request a password setup email. */
export function SecurityPasswordSection({ hasPassword, email, onError }: SecurityPasswordSectionProps) {
  const t = useTranslations("auth")
  const [setupSent, setSetupSent] = useState(false)
  const [busy, setBusy] = useState(false)

  if (!email) return null

  async function handleSendSetup() {
    const auth = getFirebaseAuth()
    if (!auth || !email || busy) return
    onError(null)
    setBusy(true)
    try {
      await sendPasswordResetEmail(auth, email)
      setSetupSent(true)
    } catch (error) {
      onError(firebaseErrorKey(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="grid gap-3">
      <h3 className="text-sm font-semibold text-fg">{t("form.security.passwordHeading")}</h3>
      {hasPassword ? (
        <PasswordUpdateForm email={email} onError={onError} />
      ) : (
        <div className="grid gap-2">
          <p className="text-xs text-fg-secondary">{t("form.security.googleOnlyHint")}</p>
          {setupSent ? (
            <Alert tone="success" title={t("form.security.passwordSetupSent", { email })} />
          ) : (
            <div>
              <Button variant="secondary" size="small" isLoading={busy} onClick={() => void handleSendSetup()}>
                {t("form.security.sendPasswordSetup")}
              </Button>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
