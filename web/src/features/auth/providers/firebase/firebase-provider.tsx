"use client"

// Firebase Auth implementation of the frontend `<AuthProvider>` adapter.
// This folder (`features/auth/providers/firebase/`) is the ONLY place in `web/src/` that imports the `firebase` SDK.
// It subscribes to Firebase Auth state changes, registers `user.getIdToken()` with `shared/api/http.ts`, supplies
// the provider-agnostic `AuthRuntime` context, and hosts the account security modal.

import { useQueryClient } from "@tanstack/react-query"
import { getRedirectResult, onIdTokenChanged, signOut as firebaseSignOut } from "firebase/auth"
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react"

import { setAuthTokenProvider } from "@/shared/api/http"

import { AuthRuntimeContext, UNCONFIGURED_AUTH_RUNTIME, type AuthRuntime } from "../../provider-contract"
import { authKeys } from "../../queries"
import { broadcastSessionChange } from "../../use-session-sync"
import { getFirebaseAuth, isFirebaseConfigured } from "./firebase-app"
import { FirebaseSecurityDialog } from "./security/security-dialog"

interface SessionSnapshot {
  isLoaded: boolean
  externalUserId: string | null
}

/**
 * Wraps the browser app in Firebase Auth when `NEXT_PUBLIC_FIREBASE_*` is set; otherwise fails closed with
 * `UNCONFIGURED_AUTH_RUNTIME` so CI builds and unconfigured local checkouts never crash or mock sign-in.
 */
export function FirebaseAuthProvider({ children }: { children: ReactNode }) {
  const configured = isFirebaseConfigured()
  const queryClient = useQueryClient()
  const [session, setSession] = useState<SessionSnapshot>({ isLoaded: !configured, externalUserId: null })
  const [securityOpen, setSecurityOpen] = useState(false)

  useEffect(() => {
    const auth = getFirebaseAuth()
    if (!auth) {
      setAuthTokenProvider(undefined)
      return
    }
    setAuthTokenProvider(async () => {
      const current = auth.currentUser
      return current ? current.getIdToken() : null
    })
    const unsubscribe = onIdTokenChanged(auth, (user) => {
      setSession({ isLoaded: true, externalUserId: user?.uid ?? null })
    })
    void getRedirectResult(auth)
      .then((result) => {
        if (result) broadcastSessionChange()
      })
      .catch(() => undefined)
    return () => {
      unsubscribe()
      setAuthTokenProvider(undefined)
    }
  }, [configured])

  const signOut = useCallback(async (redirectUrl: string) => {
    const auth = getFirebaseAuth()
    if (auth) await firebaseSignOut(auth)
    window.location.replace(redirectUrl)
  }, [])

  const openAccountSecurity = useCallback(() => {
    setSecurityOpen(true)
  }, [])

  const refreshBackendUser = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: authKeys.user })
  }, [queryClient])

  const runtime = useMemo<AuthRuntime>(() => {
    if (!configured) return UNCONFIGURED_AUTH_RUNTIME
    return {
      configured: true,
      isLoaded: session.isLoaded,
      isSignedIn: session.externalUserId !== null,
      externalUserId: session.externalUserId,
      signOut,
      openAccountSecurity,
    }
  }, [configured, session.isLoaded, session.externalUserId, signOut, openAccountSecurity])

  return (
    <AuthRuntimeContext value={runtime}>
      {children}
      {configured && session.externalUserId !== null && (
        <FirebaseSecurityDialog
          open={securityOpen}
          onOpenChange={setSecurityOpen}
          onProfileChanged={refreshBackendUser}
        />
      )}
    </AuthRuntimeContext>
  )
}
