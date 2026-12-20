"use client"

// Clerk `<SignIn />` and `<SignUp />` implementations of the provider-agnostic `SignInWidget` and `SignUpWidget`
// components. Enabled strategies (email + password and Google) are controlled server-side in the Clerk Dashboard.

import { SignIn, SignUp } from "@clerk/nextjs"

import { localizedPath, ROUTES } from "@/shared/config/routes"
import { useLanguage } from "@/shared/i18n"

import type { AuthWidgetProps } from "../../provider-contract"
import { afterSignIn, signInPath, signUpPath } from "../../sign-in-urls"
import { CLERK_APPEARANCE } from "./appearance"

function safeRedirectTarget(returnTo: string | null): string {
  const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost"
  return afterSignIn(returnTo, origin)
}

/** Clerk-powered sign-in widget (email + password and Google, as configured in Clerk Dashboard). */
export function ClerkSignInWidget({ returnTo }: AuthWidgetProps) {
  const { language } = useLanguage()
  return (
    <SignIn
      routing="path"
      path={localizedPath(ROUTES.signIn, language)}
      signUpUrl={signUpPath(returnTo, language)}
      fallbackRedirectUrl={safeRedirectTarget(returnTo)}
      appearance={CLERK_APPEARANCE}
    />
  )
}

/** Clerk-powered sign-up widget (email + password and Google, as configured in Clerk Dashboard). */
export function ClerkSignUpWidget({ returnTo }: AuthWidgetProps) {
  const { language } = useLanguage()
  return (
    <SignUp
      routing="path"
      path={localizedPath(ROUTES.signUp, language)}
      signInUrl={signInPath(returnTo ?? "", language)}
      fallbackRedirectUrl={safeRedirectTarget(returnTo)}
      appearance={CLERK_APPEARANCE}
    />
  )
}
