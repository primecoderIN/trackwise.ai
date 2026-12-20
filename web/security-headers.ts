// The security headers every page is sent with (D193, D228): Content-Security-Policy, framing, sniffing, referrer,
// permissions, and HSTS. Read by next.config.ts (headers()). API responses carry the backend's own security headers.

import { API_PREFIX } from "./src/shared/api/contracts.gen"
import { DEFAULT_PUBLIC_URL, PUBLIC_URL_SETTING } from "./src/shared/config/site"

const DEVELOPMENT = "development"
const HSTS_MAX_AGE_SECONDS = 63_072_000
const HTTPS = "https:"
const CLERK_PK_PREFIXES = ["pk_test_", "pk_live_"] as const

interface Header {
  key: string
  value: string
}

/** Derive the auth provider's Frontend API origin from NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY when present. */
function clerkFrontendOrigin(): string | null {
  const raw = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim()
  if (!raw) return null
  const prefix = CLERK_PK_PREFIXES.find((candidate) => raw.startsWith(candidate))
  if (!prefix) return null
  try {
    const host = Buffer.from(raw.slice(prefix.length), "base64").toString("utf8").replace(/\$$/, "").trim()
    if (!host || !host.includes(".") || host.includes("/") || /\s/.test(host)) return null
    return `https://${host}`
  } catch {
    return null
  }
}

function authCspSources(development: boolean) {
  const origin = clerkFrontendOrigin()
  const fapi = origin ? [origin] : development ? ["https://*.clerk.accounts.dev"] : []
  return {
    script: [...fapi, "https://challenges.cloudflare.com", "https://*.protect.clerk.com"],
    connect: [...fapi, "https://clerk-telemetry.com", "https://*.clerk-telemetry.com", "https://*.protect.clerk.com"],
    frame: ["'self'", "https://challenges.cloudflare.com", "https://*.protect.clerk.com"],
    formAction: ["'self'", ...fapi],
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
  const https = new URL(process.env[PUBLIC_URL_SETTING] || DEFAULT_PUBLIC_URL).protocol === HTTPS
  const headers: Header[] = [
    { key: "Content-Security-Policy", value: contentSecurityPolicy(development, https) },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "same-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ]
  if (https) headers.push({ key: "Strict-Transport-Security", value: `max-age=${HSTS_MAX_AGE_SECONDS}` })
  return headers
}

/** Which paths get these headers: every path except the proxied backend API (which sets its own). */
export const PAGES_SOURCE = `/((?!${API_PREFIX.slice(1)}(?:/|$)).*)`
