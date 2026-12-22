"use client"

// Google sign-in button shared by FirebaseSignInWidget and FirebaseSignUpWidget. Confined to
// `features/auth/providers/firebase/`.

import { Button, Separator } from "@primecoderin/fast-ui-react"
import { signInWithPopup, signInWithRedirect } from "firebase/auth"
import { useTranslations } from "next-intl"
import { useState } from "react"

import { broadcastSessionChange } from "../../use-session-sync"
import { createGoogleProvider, getFirebaseAuth } from "./firebase-app"
import {
  firebaseErrorKey,
  isDismissedPopupError,
  shouldFallbackToRedirect,
  type FirebaseErrorKey,
} from "./firebase-errors"

function GoogleGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="size-4 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.53 5.53 0 0 1-2.4 3.63v3.01h3.88c2.27-2.09 3.54-5.17 3.54-8.88Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.94-2.91l-3.88-3.01c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.96H1.28v3.11A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.27A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.27V6.62H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.38l4-3.11Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.43-3.43C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.62l4 3.11c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  )
}

interface GoogleSignInButtonProps {
  disabled?: boolean
  onError: (key: FirebaseErrorKey) => void
  onStart?: () => void
}

/** Launches Firebase's Google OAuth popup and reports mapped error keys on failure. */
export function GoogleSignInButton({ disabled = false, onError, onStart }: GoogleSignInButtonProps) {
  const t = useTranslations("auth")
  const [busy, setBusy] = useState(false)

  async function handleClick() {
    const auth = getFirebaseAuth()
    if (!auth || busy) return
    onStart?.()
    setBusy(true)
    const provider = createGoogleProvider()
    try {
      await signInWithPopup(auth, provider)
      broadcastSessionChange()
    } catch (error) {
      if (shouldFallbackToRedirect(error)) {
        try {
          await signInWithRedirect(auth, provider)
          return
        } catch (redirectError) {
          onError(firebaseErrorKey(redirectError))
        }
      } else if (!isDismissedPopupError(error)) {
        onError(firebaseErrorKey(error))
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Button
        variant="secondary"
        size="large"
        className="w-full"
        icon={<GoogleGlyph />}
        disabled={disabled}
        isLoading={busy}
        onClick={() => void handleClick()}
      >
        {t("form.continueWithGoogle")}
      </Button>
      <div className="flex items-center gap-3">
        <Separator className="flex-1" />
        <span className="text-xs text-fg-secondary">{t("form.orDivider")}</span>
        <Separator className="flex-1" />
      </div>
    </>
  )
}
