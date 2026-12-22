// Shared web server settings: the site's public origin (canonical URLs, sitemap, link previews, HSTS) and the
// backend API origin Next.js proxies `/api/v1/...` to (D184, D231). Part of shared/config. Zero imports on purpose:
// `next.config.ts` and `security-headers.ts` read this file before any path alias exists.

/** The web server's setting (web/.env, or the environment): the same value as the backend's PUBLIC_URL. */
export const PUBLIC_URL_SETTING = "PUBLIC_URL"

/** The development address (npm run dev), used when PUBLIC_URL and Vercel host variables are unset. */
export const DEFAULT_PUBLIC_URL = "http://localhost:5173"

/** The server-only setting naming the backend origin Next.js proxies `/api/v1/...` to (never NEXT_PUBLIC_). */
export const API_PROXY_TARGET_SETTING = "API_PROXY_TARGET"

/** Where `.\run.ps1` starts the backend locally (`127.0.0.1` avoids IPv6 `::1` localhost mismatches). */
export const DEFAULT_API_PROXY_TARGET = "http://127.0.0.1:8000"

const VERCEL_PRODUCTION_URL_SETTING = "VERCEL_PROJECT_PRODUCTION_URL"
const VERCEL_PREVIEW_URL_SETTING = "VERCEL_URL"

function trimTrailingSlashes(url: string): string {
  return url.replace(/\/+$/, "")
}

function httpsHostUrl(raw: string | undefined): string | null {
  const host = raw
    ?.trim()
    .replace(/^https?:\/\//i, "")
    .replace(/\/.*$/, "")
  return host ? `https://${host}` : null
}

/**
 * Resolve the site's canonical origin: explicit `PUBLIC_URL`, else Vercel's production/preview host, else localhost.
 */
export function resolvePublicUrl(): string {
  const explicit = process.env[PUBLIC_URL_SETTING]?.trim()
  if (explicit) return trimTrailingSlashes(explicit)
  return (
    httpsHostUrl(process.env[VERCEL_PRODUCTION_URL_SETTING]) ||
    httpsHostUrl(process.env[VERCEL_PREVIEW_URL_SETTING]) ||
    DEFAULT_PUBLIC_URL
  )
}

/** Resolve the backend API origin Next.js forwards `/api/v1/...` requests to, without trailing slashes. */
export function resolveApiProxyTarget(): string {
  const explicit = process.env[API_PROXY_TARGET_SETTING]?.trim()
  return trimTrailingSlashes(explicit || DEFAULT_API_PROXY_TARGET)
}
