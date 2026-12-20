"use client"

// Provider-agnostic frontend authentication contract. Part of the auth feature.
// Every component, hook, and page in the app reads authentication state and invokes sign-out or account security
// management through this contract — never importing an auth vendor SDK directly. Swapping the auth vendor only
// requires implementing a new adapter under `features/auth/providers/`.

import { createContext, useContext } from "react"

/** Live authentication state and actions supplied by the active auth provider adapter. */
export interface AuthRuntime {
  /** Whether the frontend auth provider has its public configuration present. */
  configured: boolean
  /** Whether the auth provider has finished reading the browser's current session state. */
  isLoaded: boolean
  /** Whether a user currently has an active session with the auth provider. */
  isSignedIn: boolean
  /** The auth provider's opaque external identifier for the current user, or null when signed out. */
  externalUserId: string | null
  /** Ends the current session at the auth provider and navigates to `redirectUrl`. */
  signOut: (redirectUrl: string) => Promise<void>
  /** Opens the auth provider's account security view (password, Google connection, active devices). */
  openAccountSecurity: () => void
}

/** Props passed to the provider adapter's sign-in and sign-up UI widgets. */
export interface AuthWidgetProps {
  /** Destination path requested before sign-in (from `?return_to=`), sanitized by `afterSignIn`. */
  returnTo: string | null
}

/** Fail-closed runtime value used when no auth provider keys are configured yet (e.g., CI builds). */
export const UNCONFIGURED_AUTH_RUNTIME: AuthRuntime = {
  configured: false,
  isLoaded: true,
  isSignedIn: false,
  externalUserId: null,
  signOut: async () => undefined,
  openAccountSecurity: () => undefined,
}

export const AuthRuntimeContext = createContext<AuthRuntime>(UNCONFIGURED_AUTH_RUNTIME)

/** Read the active auth provider's runtime state and actions. */
export function useAuthRuntime(): AuthRuntime {
  return useContext(AuthRuntimeContext)
}
