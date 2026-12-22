"use client"

// Internal Firebase-only redirect error context. Confined to `features/auth/providers/firebase/`
// so `provider-contract.ts` remains vendor-agnostic.

import { createContext, useContext } from "react"

import type { FirebaseErrorKey } from "./firebase-errors"

export interface FirebaseRedirectErrorState {
  redirectError: FirebaseErrorKey | null
  clearRedirectError: () => void
}

export const FirebaseRedirectErrorContext = createContext<FirebaseRedirectErrorState>({
  redirectError: null,
  clearRedirectError: () => undefined,
})

/** Read and clear any mapped error captured when returning from a Firebase redirect sign-in. */
export function useFirebaseRedirectError(): FirebaseRedirectErrorState {
  return useContext(FirebaseRedirectErrorContext)
}
