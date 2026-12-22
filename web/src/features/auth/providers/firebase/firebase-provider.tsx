"use client"

// Firebase Auth implementation of the frontend `<AuthProvider>` adapter.
// This folder (`features/auth/providers/firebase/`) is the ONLY place in `web/src/` that imports the `firebase` SDK.
// It subscribes to Firebase Auth state changes, waits for any pending redirect sign-in to settle, registers
// `user.getIdToken()` with `shared/api/http.ts`, supplies `AuthRuntime`, and hosts the account security modal.

import { useQueryClient } from "@tanstack/react-query"
import { onIdTokenChanged, signOut as firebaseSignOut } from "firebase/auth"
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react"

import { setAuthTokenProvider } from "@/shared/api/http"

import { AuthRuntimeContext, UNCONFIGURED_AUTH_RUNTIME, type AuthRuntime } from "../../provider-contract"
import { authKeys } from "../../queries"
import { broadcastSessionChange } from "../../use-session-sync"
import { consumeRedirectResult, getFirebaseAuth, isFirebaseConfigured } from "./firebase-app"
import type { FirebaseErrorKey } from "./firebase-errors"
import { FirebaseRedirectErrorContext } from "./redirect-error"
import { FirebaseSecurityDialog } from "./security/security-dialog"

interface SessionSnapshot {
  authStateReady: boolean
  redirectSettled: boolean
  externalUserId: string | null
}

function useFirebaseSession(configured: boolean) {
  const queryClient = useQueryClient()
  const [session, setSession] = useState<SessionSnapshot>({
    authStateReady: !configured,
    redirectSettled: !configured,
    externalUserId: null,
  })
  const [redirectError, setRedirectError] = useState<FirebaseErrorKey | null>(null)

  useEffect(() => {
    const auth = getFirebaseAuth()
    if (!auth) {
      setAuthTokenProvider(undefined)
      return
    }
    let cancelled = false
    let previousUid: string | null | undefined
    setAuthTokenProvider(async () => {
      const current = auth.currentUser
      return current ? current.getIdToken() : null
    })
    const unsubscribe = onIdTokenChanged(auth, (user) => {
      if (cancelled) return
      const nextUid = user?.uid ?? null
      if (previousUid !== undefined && previousUid !== nextUid) {
        if (nextUid === null) queryClient.removeQueries({ queryKey: authKeys.user })
        else void queryClient.invalidateQueries({ queryKey: authKeys.user })
      }
      previousUid = nextUid
      setSession((current) => ({ ...current, authStateReady: true, externalUserId: nextUid }))
    })
    void consumeRedirectResult(auth).then(({ credential, errorKey }) => {
      if (cancelled) return
      if (credential) {
        setRedirectError(null)
        void queryClient.invalidateQueries({ queryKey: authKeys.user })
        broadcastSessionChange()
      } else if (errorKey) {
        setRedirectError(errorKey)
      }
      setSession((current) => ({
        ...current,
        redirectSettled: true,
        externalUserId: credential?.user.uid ?? auth.currentUser?.uid ?? current.externalUserId,
      }))
    })
    return () => {
      cancelled = true
      unsubscribe()
      setAuthTokenProvider(undefined)
    }
  }, [configured, queryClient])

  const clearRedirectError = useCallback(() => setRedirectError(null), [])
  return {
    isLoaded: session.authStateReady && session.redirectSettled,
    externalUserId: session.externalUserId,
    redirectError,
    clearRedirectError,
  }
}

/**
 * Wraps the browser app in Firebase Auth when `NEXT_PUBLIC_FIREBASE_*` is set; otherwise fails closed with
 * `UNCONFIGURED_AUTH_RUNTIME` so CI builds and unconfigured local checkouts never crash or mock sign-in.
 */
export function FirebaseAuthProvider({ children }: { children: ReactNode }) {
  const configured = isFirebaseConfigured()
  const queryClient = useQueryClient()
  const { isLoaded, externalUserId, redirectError, clearRedirectError } = useFirebaseSession(configured)
  const [securityOpen, setSecurityOpen] = useState(false)

  const signOut = useCallback(async (redirectUrl: string) => {
    const auth = getFirebaseAuth()
    if (auth) await firebaseSignOut(auth)
    window.location.replace(redirectUrl)
  }, [])

  const openAccountSecurity = useCallback(() => setSecurityOpen(true), [])
  const refreshBackendUser = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: authKeys.user })
  }, [queryClient])

  const runtime = useMemo<AuthRuntime>(() => {
    if (!configured) return UNCONFIGURED_AUTH_RUNTIME
    return {
      configured: true,
      isLoaded,
      isSignedIn: externalUserId !== null,
      externalUserId,
      signOut,
      openAccountSecurity,
    }
  }, [configured, isLoaded, externalUserId, signOut, openAccountSecurity])

  const redirectErrorState = useMemo(() => ({ redirectError, clearRedirectError }), [redirectError, clearRedirectError])

  return (
    <AuthRuntimeContext value={runtime}>
      <FirebaseRedirectErrorContext value={redirectErrorState}>
        {children}
        {configured && externalUserId !== null && (
          <FirebaseSecurityDialog
            open={securityOpen}
            onOpenChange={setSecurityOpen}
            onProfileChanged={refreshBackendUser}
          />
        )}
      </FirebaseRedirectErrorContext>
    </AuthRuntimeContext>
  )
}
