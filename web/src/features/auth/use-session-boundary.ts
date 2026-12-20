// Enforces per-person page isolation (D192): once a page has displayed one person's data, signing out or switching
// accounts in another tab unloads/reloads the page so cached state never leaks between accounts. Provider-agnostic.

import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"

import type { SignedInUser } from "./api"
import { useAuthRuntime } from "./provider-contract"
import { currentPath, signInPath } from "./sign-in-urls"
import { useSessionSync } from "./use-session-sync"

/**
 * Watches the active auth provider state and backend `user`, unloading or redirecting whenever the signed-in person
 * leaves or changes. Returns true while the page must hide its contents because navigation/reload is underway.
 */
export function useSessionBoundary(user: SignedInUser | null | undefined): boolean {
  const router = useRouter()
  const auth = useAuthRuntime()
  useSessionSync(auth.isLoaded && (user !== undefined || !auth.isSignedIn))

  const [person, setPerson] = useState<number | undefined>(undefined)
  const [externalId, setExternalId] = useState<string | null>(null)
  if (person === undefined && user) setPerson(user.id)
  if (externalId === null && auth.externalUserId) setExternalId(auth.externalUserId)

  const signedOut = auth.isLoaded && (!auth.configured || !auth.isSignedIn)
  const replaced =
    (person !== undefined && user != null && user.id !== person) ||
    (externalId !== null && auth.externalUserId !== null && auth.externalUserId !== externalId)

  useEffect(() => {
    if (replaced) {
      window.location.reload()
    } else if (signedOut) {
      const signIn = signInPath(currentPath(window.location))
      if (person === undefined) router.replace(signIn)
      else window.location.replace(signIn)
    }
  }, [replaced, signedOut, person, router])

  return replaced || signedOut
}
