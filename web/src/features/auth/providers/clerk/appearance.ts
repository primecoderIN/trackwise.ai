// Clerk UI appearance mapped onto trackwise.ai's @primecoderin/fast-ui-react CSS custom properties so Clerk's
// <SignIn />, <SignUp />, and <UserProfile /> automatically match both light and dark themes.
// Confined to `features/auth/providers/clerk/` so nothing else depends on Clerk styling types.

import type { ComponentProps } from "react"
import type { ClerkProvider } from "@clerk/nextjs"

type ClerkAppearance = NonNullable<ComponentProps<typeof ClerkProvider>["appearance"]>

/** Theme-adaptive Clerk appearance using the app's live CSS custom properties. */
export const CLERK_APPEARANCE: ClerkAppearance = {
  options: {
    socialButtonsPlacement: "top",
    socialButtonsVariant: "blockButton",
    shimmer: true,
  },
  variables: {
    colorPrimary: "var(--fast-primary)",
    colorBackground: "var(--fast-surface)",
    colorForeground: "var(--fast-fg)",
    colorMutedForeground: "var(--fast-fg-secondary)",
    colorInput: "var(--fast-surface)",
    colorInputForeground: "var(--fast-fg)",
    colorNeutral: "var(--fast-fg)",
    colorDanger: "var(--destructive)",
    fontFamily: "var(--fast-font-family)",
    borderRadius: "0.75rem",
  },
  elements: {
    rootBox: "w-full flex justify-center",
    cardBox: "w-full shadow-md border border-border rounded-2xl overflow-hidden",
    card: "w-full bg-card shadow-none",
    headerTitle: "hidden",
    headerSubtitle: "hidden",
    formButtonPrimary: "bg-primary text-primary-foreground hover:bg-primary-hover shadow-none",
    socialButtonsBlockButton: "border border-border bg-card text-foreground hover:bg-muted/60",
    formFieldInput: "border border-input bg-card text-foreground",
    footerActionLink: "text-primary hover:text-primary-hover font-medium",
  },
}
