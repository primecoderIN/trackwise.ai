// Shared entry page for /sign-in and /sign-up: redirects authenticated users once both the auth provider and
// backend confirm the session, and shows SessionAccessDenied or SessionCheckFailed when the backend rejects or fails
// the session check instead of silently dropping back to the sign-in form.

import { useQueryClient } from "@tanstack/react-query"
import { useRouter, useSearchParams } from "next/navigation"
import { useEffect, type ReactNode } from "react"

import { AUTH } from "@/shared/api/contracts.gen"
import { localizedPath, ROUTES } from "@/shared/config/routes"
import { useLanguage } from "@/shared/i18n"
import { useMessageOf } from "@/shared/lib/use-message-of"

import { useAuthRuntime } from "../provider-contract"
import { useSignedInUser } from "../queries"
import { afterSignIn } from "../sign-in-urls"
import { broadcastSessionChange, useSessionSync } from "../use-session-sync"
import { AuthPageShell } from "./auth-page-shell"
import { SessionAccessDenied, SessionCheckFailed, SessionChecking } from "./session-screens"

interface AuthEntryPageProps {
  title: string
  description: string
  renderWidget: (returnTo: string | null) => ReactNode
}

/** Shared sign-in and sign-up entry controller with explicit backend session verification and error states. */
export function AuthEntryPage({ title, description, renderWidget }: AuthEntryPageProps) {
  const params = useSearchParams()
  const router = useRouter()
  const messageOf = useMessageOf()
  const { language } = useLanguage()
  const queryClient = useQueryClient()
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
  if (canQueryBackend && user.data === null) {
    return (
      <SessionAccessDenied
        retrying={user.isFetching}
        onRetry={() => void user.refetch()}
        onSignOut={() => {
          broadcastSessionChange()
          queryClient.clear()
          void auth.signOut(localizedPath(ROUTES.signIn, language))
        }}
      />
    )
  }
  if (canQueryBackend && user.isError && user.data === undefined) {
    return (
      <SessionCheckFailed
        message={messageOf(user.error)}
        onRetry={() => void user.refetch()}
        retrying={user.isFetching}
      />
    )
  }

  return (
    <AuthPageShell title={title} description={description}>
      {renderWidget(returnTo)}
    </AuthPageShell>
  )
}
