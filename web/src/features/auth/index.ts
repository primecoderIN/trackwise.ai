// The auth feature's public API: the app and other features import ONLY from "@/features/auth".
// - AuthProvider: wraps the app tree with the configured auth provider adapter (app/_shell/providers.tsx).
// - AuthGate: guards signed-in workspace pages (app/(client)/(app)/layout.tsx).
// - SignInPage, SignUpPage: localized authentication pages, lazy-loaded per route.
// - UserMenu, UserAvatar: signed-in identity menu and avatar.
// - useAuthRuntime, useSignedInUser, authKeys, isSignedOut: provider-agnostic runtime & query access.

import { lazyWithRetry } from "@/shared/lib/lazy-with-retry"

export { isSignedOut, type SignedInUser } from "./api"
export { AuthGate } from "./components/auth-gate"
export { UserAvatar } from "./components/user-avatar"
export { UserMenu } from "./components/user-menu"
export { useAuthRuntime, type AuthRuntime } from "./provider-contract"
export { AuthProvider } from "./providers"
export { authKeys, useSignedInUser } from "./queries"

/** Localized sign-in page, lazy-loaded inside `<Suspense>`. */
export const SignInPage = lazyWithRetry(async () => {
  const { SignInPage: page } = await import("./components/sign-in-page")
  return { default: page }
})

/** Localized sign-up page, lazy-loaded inside `<Suspense>`. */
export const SignUpPage = lazyWithRetry(async () => {
  const { SignUpPage: page } = await import("./components/sign-up-page")
  return { default: page }
})
