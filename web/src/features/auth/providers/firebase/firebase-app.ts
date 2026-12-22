// Lazy browser-only Firebase app and Auth instance setup. Confined to `features/auth/providers/firebase/` so no
// other part of the web app imports the `firebase` SDK (enforced by check_rules.py scan 8).

import { getApp, getApps, initializeApp, type FirebaseOptions } from "firebase/app"
import { getAuth, getRedirectResult, GoogleAuthProvider, type Auth, type UserCredential } from "firebase/auth"

import { firebaseErrorKey, isDismissedPopupError, type FirebaseErrorKey } from "./firebase-errors"

/** Minimum password length enforced by Firebase Email/Password authentication. */
export const MIN_PASSWORD_LENGTH = 6
/** Firebase providerId for Email & Password sign-in. */
export const PASSWORD_PROVIDER_ID = "password"
/** Firebase providerId for Google OAuth sign-in. */
export const GOOGLE_PROVIDER_ID = "google.com"

// Static dot reads allow Next.js to inline public Firebase settings at build/dev-start time.
const API_KEY = process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim() || ""
const AUTH_DOMAIN = process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim() || ""
const PROJECT_ID = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim() || ""
const APP_ID = process.env.NEXT_PUBLIC_FIREBASE_APP_ID?.trim() || ""

/** Whether the required public Firebase Auth settings are configured in `web/.env`. */
export function isFirebaseConfigured(): boolean {
  return Boolean(API_KEY && AUTH_DOMAIN && PROJECT_ID)
}

function firebaseOptions(): FirebaseOptions {
  const options: FirebaseOptions = {
    apiKey: API_KEY,
    authDomain: AUTH_DOMAIN,
    projectId: PROJECT_ID,
  }
  if (APP_ID) options.appId = APP_ID
  return options
}

/** Lazily initialize and return the browser Firebase `Auth` instance, or null during SSR or when unconfigured. */
export function getFirebaseAuth(): Auth | null {
  if (typeof window === "undefined" || !isFirebaseConfigured()) return null
  const app = getApps().length > 0 ? getApp() : initializeApp(firebaseOptions())
  return getAuth(app)
}

/** Build a GoogleAuthProvider configured to let the person pick which Google account to use. */
export function createGoogleProvider(): GoogleAuthProvider {
  const provider = new GoogleAuthProvider()
  provider.setCustomParameters({ prompt: "select_account" })
  return provider
}

export interface RedirectOutcome {
  credential: UserCredential | null
  errorKey: FirebaseErrorKey | null
}

const redirectPromises = new WeakMap<Auth, Promise<RedirectOutcome>>()

/** Consume `getRedirectResult(auth)` at most once per `Auth` instance so React StrictMode never drops the result. */
export function consumeRedirectResult(auth: Auth): Promise<RedirectOutcome> {
  const existing = redirectPromises.get(auth)
  if (existing) return existing
  const pending = getRedirectResult(auth)
    .then<RedirectOutcome>((credential) => ({ credential, errorKey: null }))
    .catch<RedirectOutcome>((error: unknown) => ({
      credential: null,
      errorKey: isDismissedPopupError(error) ? null : firebaseErrorKey(error),
    }))
  redirectPromises.set(auth, pending)
  return pending
}
