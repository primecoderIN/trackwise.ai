"use client"

// Clerk implementation of the frontend `<AuthProvider>` adapter.
// This folder (`features/auth/providers/clerk/`) is the ONLY place in `web/src/features/` that imports `@clerk/nextjs`.
// It mounts `<ClerkProvider>` when `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` is configured, registers Clerk's `getToken`
// with `shared/api/http.ts`, and supplies the provider-agnostic `AuthRuntime` context to the rest of the app.

import { ClerkProvider, useAuth, useClerk } from "@clerk/nextjs"
import { useCallback, useEffect, useMemo, useRef, type ReactNode } from "react"

import { setAuthTokenProvider } from "@/shared/api/http"
import { localizedPath, ROUTES } from "@/shared/config/routes"
import { useLanguage } from "@/shared/i18n"

import { AuthRuntimeContext, UNCONFIGURED_AUTH_RUNTIME, type AuthRuntime } from "../../provider-contract"
import { CLERK_APPEARANCE } from "./appearance"

const PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim() || ""

// Mounted as an earlier sibling before app children so its effect registers `getToken` before child queries run.
function ClerkTokenSync() {
  const { getToken } = useAuth()
  const getTokenRef = useRef(getToken)

  useEffect(() => {
    getTokenRef.current = getToken
  }, [getToken])

  useEffect(() => {
    setAuthTokenProvider(() => getTokenRef.current())
    return () => setAuthTokenProvider(undefined)
  }, [])

  return null
}

function ClerkSessionBridge({ children }: { children: ReactNode }) {
  const { isLoaded, isSignedIn, userId } = useAuth()
  const clerk = useClerk()

  const signOut = useCallback(
    async (redirectUrl: string) => {
      await clerk.signOut({ redirectUrl })
    },
    [clerk],
  )

  const openAccountSecurity = useCallback(() => {
    clerk.openUserProfile({ appearance: CLERK_APPEARANCE })
  }, [clerk])

  const runtime = useMemo<AuthRuntime>(
    () => ({
      configured: true,
      isLoaded,
      isSignedIn: Boolean(isSignedIn),
      externalUserId: userId ?? null,
      signOut,
      openAccountSecurity,
    }),
    [isLoaded, isSignedIn, userId, signOut, openAccountSecurity],
  )

  return <AuthRuntimeContext value={runtime}>{children}</AuthRuntimeContext>
}

/**
 * Wraps the browser app in Clerk when `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` is set; otherwise fails closed with
 * `UNCONFIGURED_AUTH_RUNTIME` so CI builds and unconfigured local checkouts never crash or mock sign-in.
 */
export function ClerkAuthProvider({ children }: { children: ReactNode }) {
  const { language } = useLanguage()

  useEffect(() => {
    if (!PUBLISHABLE_KEY) setAuthTokenProvider(undefined)
  }, [])

  if (!PUBLISHABLE_KEY) {
    return <AuthRuntimeContext value={UNCONFIGURED_AUTH_RUNTIME}>{children}</AuthRuntimeContext>
  }

  return (
    <ClerkProvider
      publishableKey={PUBLISHABLE_KEY}
      signInUrl={localizedPath(ROUTES.signIn, language)}
      signUpUrl={localizedPath(ROUTES.signUp, language)}
      afterSignOutUrl={localizedPath(ROUTES.signIn, language)}
      appearance={CLERK_APPEARANCE}
    >
      <ClerkTokenSync />
      <ClerkSessionBridge>{children}</ClerkSessionBridge>
    </ClerkProvider>
  )
}
