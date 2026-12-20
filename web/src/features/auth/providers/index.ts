// Frontend auth provider selection seam: the ONE place in `features/auth/` that binds the active auth adapter.
// To replace Clerk with another auth provider, add a sibling folder under `providers/<vendor>/` implementing
// `AuthProvider`, `SignInWidget`, and `SignUpWidget`, then point these three exports at it.

export { ClerkAuthProvider as AuthProvider } from "./clerk/clerk-provider"
export { ClerkSignInWidget as SignInWidget, ClerkSignUpWidget as SignUpWidget } from "./clerk/clerk-widgets"
