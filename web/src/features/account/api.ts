// The account feature's API calls and their types: personal access tokens, onboarding welcome acceptance, and
// persisted user preferences. Every call acts strictly for the signed-in person on the server (D190).

import { api, unwrap, unwrapEmpty, type Schemas } from "@/shared/api/http"

/** One access token, as listed: its name, last characters, dates and whether it has expired; never the token itself. */
export type AccessToken = Schemas["AccessTokenRead"]
/** A token just made: its details and the token itself, sent this once only. */
export type CreatedAccessToken = Schemas["CreatedAccessToken"]
/** The body of POST /account/tokens: the new token's name and how many days it works. */
export type NewAccessToken = Schemas["NewAccessToken"]
/** How many days a token may work: one of the lifetimes the server offers. */
export type TokenLifetime = NonNullable<NewAccessToken["lifetime_days"]>
/** The body of POST /account/welcome: records welcome completion and the accepted terms version. */
export type WelcomeAcceptance = Schemas["WelcomeAcceptance"]
/** The body of PATCH /account/preferences: partial update of language, default currency, or timezone. */
export type UserPreferencesChange = Schemas["UserPreferencesChange"]
/** The updated account details returned by PATCH /account/preferences. */
export type CurrentUser = Schemas["CurrentUser"]

/** The person's access tokens, newest first. Throws ApiError if it fails. */
export function listAccessTokens(signal?: AbortSignal): Promise<AccessToken[]> {
  return unwrap(api.GET("/api/v1/account/tokens", { signal }))
}

/** Makes a token and returns it, the only time it's ever sent. Throws ApiError with the backend's reason. */
export function createAccessToken(token: NewAccessToken): Promise<CreatedAccessToken> {
  return unwrap(api.POST("/api/v1/account/tokens", { body: token }))
}

/** Revokes a token (it stops working at once). Throws ApiError if it fails. */
export function revokeAccessToken(id: number): Promise<void> {
  return unwrapEmpty(api.DELETE("/api/v1/account/tokens/{token_id}", { params: { path: { token_id: id } } }))
}

/** Records that the signed-in person finished the first-run welcome flow and accepted the terms. */
export function completeWelcome(body: WelcomeAcceptance): Promise<void> {
  return unwrapEmpty(api.POST("/api/v1/account/welcome", { body }))
}

/** Updates the signed-in person's preferred language, default currency, and/or timezone. */
export function updatePreferences(body: UserPreferencesChange): Promise<CurrentUser> {
  return unwrap(api.PATCH("/api/v1/account/preferences", { body }))
}
