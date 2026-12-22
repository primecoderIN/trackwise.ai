"use client"

// Account security modal opened by `useAuthRuntime().openAccountSecurity()` from Settings' SecurityCard.
// Composes sign-in methods, email verification, and password sections for Firebase Auth.
// Confined to `features/auth/providers/firebase/security/`.

import { Alert, Button, Dialog, Separator } from "@primecoderin/fast-ui-react"
import { ShieldCheck } from "lucide-react"
import { useTranslations } from "next-intl"
import { useState } from "react"

import { getFirebaseAuth, GOOGLE_PROVIDER_ID, PASSWORD_PROVIDER_ID } from "../firebase-app"
import type { FirebaseErrorKey } from "../firebase-errors"
import { EmailVerificationSection, SignInMethodsSection } from "./security-methods"
import { SecurityPasswordSection } from "./security-password"

interface FirebaseSecurityDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onProfileChanged: () => void
}

function SecurityDialogBody({ onProfileChanged }: { onProfileChanged: () => void }) {
  const t = useTranslations("auth")
  const [errorKey, setErrorKey] = useState<FirebaseErrorKey | null>(null)
  const [googleLinked, setGoogleLinked] = useState(false)
  const user = getFirebaseAuth()?.currentUser ?? null
  if (!user) return null
  const providers = new Set(user.providerData.map((entry) => entry.providerId))
  const hasPassword = providers.has(PASSWORD_PROVIDER_ID)
  const hasGoogle = googleLinked || providers.has(GOOGLE_PROVIDER_ID)

  return (
    <div className="grid gap-5">
      {errorKey && <Alert tone="error" title={t(`form.errors.${errorKey}`)} />}
      {googleLinked && <Alert tone="success" title={t("form.security.googleLinked")} />}
      <SignInMethodsSection
        user={user}
        hasPassword={hasPassword}
        hasGoogle={hasGoogle}
        onLinked={() => {
          setGoogleLinked(true)
          onProfileChanged()
        }}
        onError={setErrorKey}
      />
      {user.email && (
        <>
          <Separator />
          <EmailVerificationSection user={user} email={user.email} onError={setErrorKey} />
          <Separator />
          <SecurityPasswordSection hasPassword={hasPassword} email={user.email} onError={setErrorKey} />
        </>
      )}
    </div>
  )
}

/** Provider-managed security dialog invoked by Settings' SecurityCard. */
export function FirebaseSecurityDialog({ open, onOpenChange, onProfileChanged }: FirebaseSecurityDialogProps) {
  const t = useTranslations("auth")
  const tCommon = useTranslations("common")

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      size="narrow"
      icon={<ShieldCheck className="size-4" aria-hidden="true" />}
      title={t("form.security.title")}
      description={t("form.security.description")}
      closeLabel={tCommon("ui.close")}
      actions={
        <Button variant="primary" onClick={() => onOpenChange(false)}>
          {t("form.security.done")}
        </Button>
      }
    >
      {open && <SecurityDialogBody onProfileChanged={onProfileChanged} />}
    </Dialog>
  )
}
