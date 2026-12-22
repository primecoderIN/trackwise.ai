// Pure Firebase Auth error mapping: converts FirebaseError codes into localized `auth.form.errors.*` keys so raw
// vendor exception text never reaches the UI (D180). Confined to `features/auth/providers/firebase/`.

import { FirebaseError } from "firebase/app"

/** Keys under `auth.form.errors` in `features/auth/i18n/en.ts`. */
export type FirebaseErrorKey =
  | "invalidCredential"
  | "emailInUse"
  | "weakPassword"
  | "invalidEmail"
  | "tooManyRequests"
  | "popupBlocked"
  | "storageBlocked"
  | "unauthorizedDomain"
  | "requiresRecentLogin"
  | "providerAlreadyLinked"
  | "credentialInUse"
  | "networkFailed"
  | "userDisabled"
  | "methodDisabled"
  | "generic"

const SILENT_POPUP_CODES = new Set([
  "auth/popup-closed-by-user",
  "auth/cancelled-popup-request",
  "auth/redirect-cancelled-by-user",
])
const REDIRECT_FALLBACK_CODES = new Set(["auth/popup-blocked", "auth/operation-not-supported-in-this-environment"])

const CODE_TO_KEY: Readonly<Record<string, FirebaseErrorKey>> = {
  "auth/invalid-credential": "invalidCredential",
  "auth/invalid-login-credentials": "invalidCredential",
  "auth/wrong-password": "invalidCredential",
  "auth/user-not-found": "invalidCredential",
  "auth/email-already-in-use": "emailInUse",
  "auth/account-exists-with-different-credential": "emailInUse",
  "auth/weak-password": "weakPassword",
  "auth/invalid-email": "invalidEmail",
  "auth/too-many-requests": "tooManyRequests",
  "auth/popup-blocked": "popupBlocked",
  "auth/missing-initial-state": "storageBlocked",
  "auth/web-storage-unsupported": "storageBlocked",
  "auth/unauthorized-domain": "unauthorizedDomain",
  "auth/requires-recent-login": "requiresRecentLogin",
  "auth/provider-already-linked": "providerAlreadyLinked",
  "auth/credential-already-in-use": "credentialInUse",
  "auth/email-already-exists": "emailInUse",
  "auth/network-request-failed": "networkFailed",
  "auth/user-disabled": "userDisabled",
  "auth/operation-not-allowed": "methodDisabled",
}

/** Whether `error` represents the person deliberately dismissing a Google sign-in popup. */
export function isDismissedPopupError(error: unknown): boolean {
  return error instanceof FirebaseError && SILENT_POPUP_CODES.has(error.code)
}

/** Whether a blocked or unsupported popup error should automatically fall back to redirect sign-in. */
export function shouldFallbackToRedirect(error: unknown): boolean {
  return error instanceof FirebaseError && REDIRECT_FALLBACK_CODES.has(error.code)
}

/** Map a Firebase SDK error to a localized `auth.form.errors.*` message key without leaking raw SDK wording. */
export function firebaseErrorKey(error: unknown): FirebaseErrorKey {
  if (!(error instanceof FirebaseError)) return "generic"
  const mapped = Object.hasOwn(CODE_TO_KEY, error.code) ? CODE_TO_KEY[error.code] : undefined
  return mapped ?? "generic"
}

/** Basic client-side syntax check for an email address before calling Firebase. */
export function isPlausibleEmail(email: string): boolean {
  const trimmed = email.trim()
  const at = trimmed.indexOf("@")
  return at > 0 && trimmed.indexOf(".", at + 2) > at + 2 && !/\s/.test(trimmed)
}
