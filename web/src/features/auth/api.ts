// The auth feature's API calls and types: who is signed in on the backend (`GET /api/v1/auth/user`).
// The session JWT is attached automatically by `shared/api/http.ts` via the registered auth token provider.

import { api, ApiError, unwrap, type Schemas } from "@/shared/api/http"

/** Who is signed in on the backend: profile, preferences, and onboarding state. */
export type SignedInUser = Schemas["CurrentUser"]

// The status the API answers when there's no active backend session (the backend's AuthenticationError).
const SIGNED_OUT = 401

/** Whether `error` says the session has ended (or wasn't accepted by the backend): a 401 from any API call. */
export function isSignedOut(error: unknown): boolean {
  return error instanceof ApiError && error.status === SIGNED_OUT
}

/**
 * Who is signed in on the backend; null when the backend rejects the session with 401.
 * Throws ApiError for anything else (backend unreachable, 5xx).
 */
export async function getSignedInUser(signal?: AbortSignal): Promise<SignedInUser | null> {
  try {
    return await unwrap(api.GET("/api/v1/auth/user", { signal }))
  } catch (error) {
    if (isSignedOut(error)) return null
    throw error
  }
}
