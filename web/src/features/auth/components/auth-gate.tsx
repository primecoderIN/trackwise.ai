// The session check in front of every signed-in page. Part of the auth feature (components/); provider-agnostic.
// The server protects all data (every API route verifies the session JWT and scopes rows by owner_id, D190); this
// gate orchestrates loading, redirects signed-out visitors to /sign-in, and enforces D192 per-person page isolation.

import { useQueryClient } from "@tanstack/react-query"
import type { ReactNode } from "react"

import { localizedPath, ROUTES } from "@/shared/config/routes"
import { useLanguage } from "@/shared/i18n"
import { useMessageOf } from "@/shared/lib/use-message-of"

import { useAuthRuntime } from "../provider-contract"
import { useSignedInUser } from "../queries"
import { useSessionBoundary } from "../use-session-boundary"
import { broadcastSessionChange } from "../use-session-sync"
import { SessionAccessDenied, SessionCheckFailed, SessionChecking } from "./session-screens"

/** Draws `children` once both the auth provider and backend confirm the active user. */
export function AuthGate({ children }: { children: ReactNode }) {
  const messageOf = useMessageOf()
  const { language } = useLanguage()
  const queryClient = useQueryClient()
  const auth = useAuthRuntime()
  const readyForBackend = auth.configured && auth.isLoaded && auth.isSignedIn
  const user = useSignedInUser(readyForBackend)
  const leaving = useSessionBoundary(readyForBackend ? user.data : undefined)

  if (!auth.isLoaded || leaving) return <SessionChecking />
  if (user.data) return children
  if (readyForBackend && user.data === null) {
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
  if (user.isError && user.data === undefined) {
    return (
      <SessionCheckFailed message={messageOf(user.error)} onRetry={() => user.refetch()} retrying={user.isFetching} />
    )
  }
  return <SessionChecking />
}
