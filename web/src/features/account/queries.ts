// The account feature's server state, through TanStack Query: cache keys, access token queries/mutations, welcome
// completion, and preference updates. Components use these hooks rather than api.ts.

import { useMutation, useQuery } from "@tanstack/react-query"

import { DATA_SCOPES } from "@/shared/config/data-scopes"

import { completeWelcome, createAccessToken, listAccessTokens, revokeAccessToken, updatePreferences } from "./api"

const ROOT = ["account"] as const

/** TanStack Query keys for the account feature, all filed under ["account", ...]. */
export const accountKeys = {
  all: ROOT,
  tokens: [...ROOT, "tokens"] as const,
}

const CHANGES_TOKENS = { changes: DATA_SCOPES.accessTokens } as const
const CHANGES_ACCOUNT = { changes: DATA_SCOPES.account } as const

/** The person's access tokens. */
export function useAccessTokens() {
  return useQuery({ queryKey: accountKeys.tokens, queryFn: ({ signal }) => listAccessTokens(signal) })
}

/**
 * Makes a token: `mutate({ name, lifetime_days })`; its answer holds the token, the only time it's sent. gcTime 0:
 * prevents the secret token from lingering in the mutation cache after the dialog closes.
 */
export function useCreateAccessToken() {
  return useMutation({ mutationFn: createAccessToken, meta: CHANGES_TOKENS, gcTime: 0 })
}

/** Revokes a token: `mutate(tokenId)`. */
export function useRevokeAccessToken() {
  return useMutation({ mutationFn: revokeAccessToken, meta: CHANGES_TOKENS })
}

/** Records welcome completion and terms acceptance on the person's account. */
export function useCompleteWelcome() {
  return useMutation({ mutationFn: completeWelcome, meta: CHANGES_ACCOUNT })
}

/** Updates the person's saved language, default currency, or timezone preferences. */
export function useUpdatePreferences() {
  return useMutation({ mutationFn: updatePreferences, meta: CHANGES_ACCOUNT })
}
