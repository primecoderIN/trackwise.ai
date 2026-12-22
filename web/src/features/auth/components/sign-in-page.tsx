// The sign-in page (/sign-in): delegates session verification and redirect handling to AuthEntryPage and renders
// the active auth provider's SignInWidget. Provider-agnostic.

import { useTranslations } from "next-intl"

import { APP_NAME } from "@/shared/config/app"

import { SignInWidget } from "../providers"
import { AuthEntryPage } from "./auth-entry-page"

/** Localized sign-in screen delegating authentication UI to the configured auth provider adapter. */
export function SignInPage() {
  const t = useTranslations("auth")
  return (
    <AuthEntryPage
      title={t("signIn.title", { app: APP_NAME })}
      description={t("signIn.description")}
      renderWidget={(returnTo) => <SignInWidget returnTo={returnTo} />}
    />
  )
}
