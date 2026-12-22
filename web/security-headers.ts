// The security headers every page is sent with (D193, D229): Content-Security-Policy, framing, sniffing, referrer,
// permissions, and HSTS. Read by next.config.ts (headers()). API responses carry the backend's own security headers.

import { API_PREFIX } from "./src/shared/api/contracts.gen"
import { resolvePublicUrl } from "./src/shared/config/site"

const DEVELOPMENT = "development"
const HSTS_MAX_AGE_SECONDS = 63_072_000
const HTTPS = "https:"

interface Header {
  key: string
  value: string
}

/** Derive the configured Firebase Auth domain origin (`https://<authDomain>`) when present. */
function firebaseAuthDomainOrigin(): string | null {
  const raw = process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim()
  if (!raw) return null
  const host = raw
    .replace(/^https?:\/\//i, "")
    .replace(/\/.*$/, "")
    .trim()
  if (!host || !host.includes(".") || /\s/.test(host)) return null
  return `https://${host}`
}

function authCspSources(development: boolean) {
  const authOrigin = firebaseAuthDomainOrigin()
  const authDomains = authOrigin ? [authOrigin] : development ? ["https://*.firebaseapp.com"] : []
  return {
    script: [...authDomains, "https://apis.google.com", "https://www.gstatic.com"],
    connect: [
      ...authDomains,
      "https://identitytoolkit.googleapis.com",
      "https://securetoken.googleapis.com",
      "https://www.googleapis.com",
      "https://apis.google.com",
    ],
    frame: ["'self'", ...authDomains, "https://accounts.google.com", "https://apis.google.com"],
    formAction: ["'self'", ...authDomains, "https://accounts.google.com"],
  }
}

function contentSecurityPolicy(development: boolean, https: boolean): string {
  const auth = authCspSources(development)
  const scriptSrc = ["'self'", "'unsafe-inline'", ...(development ? ["'unsafe-eval'"] : []), ...auth.script]
  const connectSrc = ["'self'", ...(development ? ["ws:"] : []), ...auth.connect]
  const directives = [
    "default-src 'self'",
    `script-src ${scriptSrc.join(" ")}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    "worker-src 'self' blob:",
    `connect-src ${connectSrc.join(" ")}`,
    `frame-src ${auth.frame.join(" ")}`,
    "object-src 'none'",
    "base-uri 'self'",
    `form-action ${auth.formAction.join(" ")}`,
    "frame-ancestors 'none'",
  ]
  if (https) directives.push("upgrade-insecure-requests")
  return directives.join("; ")
}

/** Security headers applied to all non-API pages (fixed at build/dev start alongside NEXT_PUBLIC_* / PUBLIC_URL). */
export function securityHeaders(): Header[] {
  const development = process.env.NODE_ENV === DEVELOPMENT
  const https = new URL(resolvePublicUrl()).protocol === HTTPS
  const headers: Header[] = [
    { key: "Content-Security-Policy", value: contentSecurityPolicy(development, https) },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "same-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
    // Allow Google OAuth popups opened by this page while isolating against cross-origin openers.
    { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  ]
  if (https) headers.push({ key: "Strict-Transport-Security", value: `max-age=${HSTS_MAX_AGE_SECONDS}` })
  return headers
}

/** Dedicated headers for the root service worker script so browsers always revalidate updates under a tight CSP. */
export function serviceWorkerHeaders(): Header[] {
  return [
    { key: "Content-Type", value: "application/javascript; charset=utf-8" },
    { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
    { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
    { key: "X-Content-Type-Options", value: "nosniff" },
  ]
}

/** Root service worker script path paired with `serviceWorkerHeaders()`. */
export const SW_SOURCE = "/sw.js"

/** Which paths get these headers: every path except the proxied backend API and Firebase auth handler paths. */
export const PAGES_SOURCE = `/((?!${API_PREFIX.slice(1)}(?:/|$)|__/(?:auth|firebase)(?:/|$)).*)`
