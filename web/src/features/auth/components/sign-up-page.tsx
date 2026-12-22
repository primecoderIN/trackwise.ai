// The sign-up page (/sign-up): delegates session verification and redirect handling to AuthEntryPage and renders
// the active auth provider's SignUpWidget. Provider-agnostic.

import { useTranslations } from "next-intl"

import { APP_NAME } from "@/shared/config/app"

import { SignUpWidget } from "../providers"
import { AuthEntryPage } from "./auth-entry-page"

/** Localized sign-up screen delegating registration UI to the configured auth provider adapter. */
export function SignUpPage() {
  const t = useTranslations("auth")
  return (
    <AuthEntryPage
      title={t("signUp.title", { app: APP_NAME })}
      description={t("signUp.description")}
      renderWidget={(returnTo) => <SignUpWidget returnTo={returnTo} />}
    />
  )
}
