// The sign-in page (/sign-in): redirects already-authenticated users to `return_to` or Dashboard; otherwise renders
// the active auth provider's sign-in widget inside AuthPageShell. Provider-agnostic.

import { useRouter, useSearchParams } from "next/navigation"
import { useTranslations } from "next-intl"
import { useEffect } from "react"

import { AUTH } from "@/shared/api/contracts.gen"
import { APP_NAME } from "@/shared/config/app"

import { useAuthRuntime } from "../provider-contract"
import { SignInWidget } from "../providers"
import { useSignedInUser } from "../queries"
import { afterSignIn } from "../sign-in-urls"
import { useSessionSync } from "../use-session-sync"
import { AuthPageShell } from "./auth-page-shell"
import { SessionChecking } from "./session-screens"

/** Localized sign-in screen delegating authentication UI to the configured auth provider adapter. */
export function SignInPage() {
  const t = useTranslations("auth")
  const params = useSearchParams()
  const router = useRouter()
  const auth = useAuthRuntime()
  const canQueryBackend = auth.configured && auth.isLoaded && auth.isSignedIn
  const user = useSignedInUser(canQueryBackend)
  useSessionSync(auth.isLoaded)
  const returnTo = params.get(AUTH.params.returnTo)

  useEffect(() => {
    if (canQueryBackend && user.data) {
      router.replace(afterSignIn(returnTo, window.location.origin))
    }
  }, [canQueryBackend, user.data, returnTo, router])

  if (!auth.isLoaded || (canQueryBackend && (user.isPending || user.data))) {
    return <SessionChecking />
  }

  return (
    <AuthPageShell title={t("signIn.title", { app: APP_NAME })} description={t("signIn.description")}>
      <SignInWidget returnTo={returnTo} />
    </AuthPageShell>
  )
}
