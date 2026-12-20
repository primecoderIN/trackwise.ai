// The auth feature's server state through TanStack Query: cache keys and the signed-in user query hook.
// Used by AuthGate, UserMenu, SignInPage/SignUpPage, and account Profile/Preferences; `authKeys` is public so
// `app/_shell/query-client.ts` can re-check who is signed in whenever any API call answers 401.

import { useQuery } from "@tanstack/react-query"

import { getSignedInUser } from "./api"

// Re-check backend user profile/preferences after 5 minutes on focus or navigation, or immediately on 401.
const USER_FRESH_MS = 5 * 60 * 1000

const ROOT = ["auth"] as const

/** TanStack Query keys for the auth feature, all filed under ["auth", ...]. */
export const authKeys = {
  all: ROOT,
  user: [...ROOT, "user"] as const,
}

/**
 * Who is signed in on the backend: `data` is the user, null on 401, undefined while loading or disabled.
 * Pass `enabled = false` before the auth provider reports an active session so signed-out views skip futile 401s.
 */
export function useSignedInUser(enabled = true) {
  return useQuery({
    queryKey: authKeys.user,
    queryFn: ({ signal }) => getSignedInUser(signal),
    staleTime: USER_FRESH_MS,
    enabled,
  })
}
