"use client"

// Sign-in methods (Email/Password & Google linking) and email verification sections inside FirebaseSecurityDialog.
// Confined to `features/auth/providers/firebase/security/`.

import { Alert, Button, StatusBadge } from "@primecoderin/fast-ui-react"
import { linkWithPopup, linkWithRedirect, sendEmailVerification, type User } from "firebase/auth"
import { useTranslations } from "next-intl"
import { useState } from "react"

import { createGoogleProvider } from "../firebase-app"
import {
  firebaseErrorKey,
  isDismissedPopupError,
  shouldFallbackToRedirect,
  type FirebaseErrorKey,
} from "../firebase-errors"

interface SignInMethodsSectionProps {
  user: User
  hasPassword: boolean
  hasGoogle: boolean
  onLinked: () => void
  onError: (key: FirebaseErrorKey | null) => void
}

/** Shows Email/Password and Google connection status and lets email-only users link a Google account. */
export function SignInMethodsSection({ user, hasPassword, hasGoogle, onLinked, onError }: SignInMethodsSectionProps) {
  const t = useTranslations("auth")
  const [linking, setLinking] = useState(false)

  async function handleLinkGoogle() {
    if (linking) return
    onError(null)
    setLinking(true)
    const provider = createGoogleProvider()
    try {
      await linkWithPopup(user, provider)
      await user.getIdToken(true)
      onLinked()
    } catch (error) {
      if (shouldFallbackToRedirect(error)) {
        try {
          await linkWithRedirect(user, provider)
          return
        } catch (redirectError) {
          onError(firebaseErrorKey(redirectError))
        }
      } else if (!isDismissedPopupError(error)) {
        onError(firebaseErrorKey(error))
      }
    } finally {
      setLinking(false)
    }
  }

  return (
    <section className="grid gap-3">
      <h3 className="text-sm font-semibold text-fg">{t("form.security.methodsHeading")}</h3>
      <div className="flex items-center justify-between gap-3 rounded-lg border border-border/70 px-3 py-2.5">
        <span className="text-sm text-fg">{t("form.security.emailPasswordMethod")}</span>
        <StatusBadge tone={hasPassword ? "success" : "neutral"} size="small" dot>
          {hasPassword ? t("form.security.connected") : t("form.security.notConnected")}
        </StatusBadge>
      </div>
      <div className="flex items-center justify-between gap-3 rounded-lg border border-border/70 px-3 py-2.5">
        <span className="text-sm text-fg">{t("form.security.googleMethod")}</span>
        {hasGoogle ? (
          <StatusBadge tone="success" size="small" dot>
            {t("form.security.connected")}
          </StatusBadge>
        ) : (
          <Button variant="secondary" size="small" isLoading={linking} onClick={() => void handleLinkGoogle()}>
            {linking ? t("form.security.linkingGoogle") : t("form.security.linkGoogle")}
          </Button>
        )}
      </div>
    </section>
  )
}

interface EmailVerificationSectionProps {
  user: User
  email: string
  onError: (key: FirebaseErrorKey | null) => void
}

/** Displays email verification status and allows unverified accounts to send a verification email. */
export function EmailVerificationSection({ user, email, onError }: EmailVerificationSectionProps) {
  const t = useTranslations("auth")
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)

  async function handleSend() {
    if (sending) return
    onError(null)
    setSending(true)
    try {
      await sendEmailVerification(user)
      setSent(true)
    } catch (error) {
      onError(firebaseErrorKey(error))
    } finally {
      setSending(false)
    }
  }

  return (
    <section className="grid gap-3">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-fg">{t("form.security.emailHeading")}</h3>
        <StatusBadge tone={user.emailVerified ? "success" : "warning"} size="small" dot>
          {user.emailVerified ? t("form.security.emailVerified") : t("form.security.emailUnverified")}
        </StatusBadge>
      </div>
      {!user.emailVerified &&
        (sent ? (
          <Alert tone="success" title={t("form.security.verificationSent", { email })} />
        ) : (
          <div>
            <Button variant="secondary" size="small" isLoading={sending} onClick={() => void handleSend()}>
              {sending ? t("form.security.sendingVerification") : t("form.security.sendVerification")}
            </Button>
          </div>
        ))}
    </section>
  )
}
