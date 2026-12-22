// Frontend auth provider selection seam: the ONE place in `features/auth/` that binds the active auth adapter.
// To replace Firebase Auth with another auth provider, add a sibling folder under `providers/<vendor>/` implementing
// `AuthProvider`, `SignInWidget`, and `SignUpWidget`, then point these three exports at it.

export { FirebaseAuthProvider as AuthProvider } from "./firebase/firebase-provider"
export { FirebaseSignInWidget as SignInWidget } from "./firebase/sign-in-widget"
export { FirebaseSignUpWidget as SignUpWidget } from "./firebase/sign-up-widget"
