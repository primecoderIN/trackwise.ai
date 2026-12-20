// Pure URL helpers for sign-in, sign-up, and post-authentication return paths. Part of the auth feature.
// Every path and query parameter comes from the generated contract (AUTH) and ROUTES.

import { API_PREFIX, AUTH } from "@/shared/api/contracts.gen"
import { localizedPath, ROUTES } from "@/shared/config/routes"
import type { Language } from "@/shared/i18n/languages"

// Paths afterSignIn never sends a person back to (auth pages themselves, the API, or the MCP endpoint).
const BLOCKED_RETURN_PREFIXES = [ROUTES.signIn, ROUTES.signUp, API_PREFIX, "/mcp"] as const

function hasControlChars(text: string): boolean {
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i)
    if (code < 32 || code === 127) return true
  }
  return false
}

/** The sign-in page path, preserving `returnTo` unless it is already the default dashboard. */
export function signInPath(returnTo: string, language?: Language): string {
  const base = language ? localizedPath(ROUTES.signIn, language) : ROUTES.signIn
  if (!returnTo || returnTo === ROUTES.dashboard) return base
  return `${base}?${new URLSearchParams({ [AUTH.params.returnTo]: returnTo })}`
}

/** The sign-up page path, preserving `returnTo` unless it is already the default dashboard. */
export function signUpPath(returnTo: string | null, language?: Language): string {
  const base = language ? localizedPath(ROUTES.signUp, language) : ROUTES.signUp
  if (!returnTo || returnTo === ROUTES.dashboard) return base
  return `${base}?${new URLSearchParams({ [AUTH.params.returnTo]: returnTo })}`
}

/** The browser's current path, query, and hash: what sign-in should return the person to. */
export function currentPath(location: Pick<Location, "pathname" | "search" | "hash">): string {
  return `${location.pathname}${location.search}${location.hash}`
}

/**
 * `url` as a safe path on `origin`, or null if it leaves this site or uses an unsafe scheme.
 * Query parameters and redirects from the address bar are untrusted network data and always checked here.
 */
export function ownSitePath(url: string, origin: string): string | null {
  if (!url || url.startsWith("//") || url.includes("\\") || hasControlChars(url)) return null
  if (!url.startsWith("/") && !url.startsWith(origin)) return null
  try {
    const target = new URL(url, origin)
    if (target.origin !== origin || !target.pathname.startsWith("/") || target.pathname.startsWith("//")) return null
    return `${target.pathname}${target.search}${target.hash}`
  } catch {
    return null
  }
}

function isBlockedReturnPath(pathname: string): boolean {
  return BLOCKED_RETURN_PREFIXES.some(
    (blocked) => pathname === blocked || pathname.startsWith(`${blocked}/`) || pathname.endsWith(blocked),
  )
}

/**
 * Safe destination after signing in or signing up: `returnTo` if it stays on this site and isn't an auth/API/MCP
 * path; otherwise the dashboard.
 */
export function afterSignIn(returnTo: string | null, origin: string): string {
  const path = returnTo ? ownSitePath(returnTo, origin) : null
  if (!path) return ROUTES.dashboard
  const pathname = new URL(path, origin).pathname
  return isBlockedReturnPath(pathname) ? ROUTES.dashboard : path
}
