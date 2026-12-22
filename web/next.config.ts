// The web app's Next.js setup: the rewrite that puts the API on the web app's own origin, the proxy settings it needs,
// and the pages' security headers. Read by `next dev`, `next build` and `next start`. It imports the generated contract
// (no imports of its own), so the proxied prefix can't disagree with the app's API calls.

import type { NextConfig } from "next"
import createNextIntlPlugin from "next-intl/plugin"

import { PAGES_SOURCE, securityHeaders, serviceWorkerHeaders, SW_SOURCE } from "./security-headers"
import { API_PREFIX } from "./src/shared/api/contracts.gen"
import { resolveApiProxyTarget } from "./src/shared/config/site"
import { DEFAULT_LANGUAGE, LANGUAGE_CODES } from "./src/shared/i18n/languages"

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts")

// How long a proxied call may go without a byte before Next gives up (its default is 30 s). /parse and reading a
// receipt wait on Gemini for up to two attempts of 60 s with nothing sent meanwhile; the assistant's stream pings
// every 15 s, so it never comes close.
const PROXY_TIMEOUT_MS = 180_000

const target = resolveApiProxyTarget()
const FIREBASE_PROJECT_ID_RE = /^[A-Za-z0-9][A-Za-z0-9-]{0,127}$/

function firebaseAuthOrigin(): string | null {
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim() || ""
  if (!FIREBASE_PROJECT_ID_RE.test(projectId)) return null
  return `https://${projectId}.firebaseapp.com`
}

/**
 * Next.js's configuration (https://nextjs.org/docs/app/api-reference/config/next-config-js).
 * - The browser calls /api/v1/... on the web app's origin, and Next forwards it to the backend (D184, D188, D231).
 *   Using `afterFiles` lets the dedicated SSE streaming route handler (`app/api/v1/agent/route.ts`) handle streaming
 *   assistant runs on Vercel while every other `/api/v1/*` route rewrites directly to the backend before `[lang]`.
 * - Every page gets the security headers (security-headers.ts, D193); the API's responses carry the backend's.
 * - No compression: Next would gzip the assistant's Server-Sent Events too, and hold them back until a buffer fills.
 *   In production the reverse proxy in front compresses (and is set not to buffer the stream).
 * - No "X-Powered-By" header: it only tells others what the server runs.
 * - No generated web/AGENTS.md: `next dev` would write one for AI agents. The repository's rules live in one file, the
 *   root AGENTS.md, which points agents to the Next.js docs bundled in node_modules/next/dist/docs instead.
 */
const LEGACY_REDIRECTS = [
  { source: "/security", destination: "/faq" },
  { source: "/privacy", destination: "/privacy-policy" },
  { source: "/terms", destination: "/terms-of-service" },
] as const

const config: NextConfig = {
  compress: false,
  poweredByHeader: false,
  agentRules: false,
  async headers() {
    return [
      { source: PAGES_SOURCE, headers: securityHeaders() },
      { source: SW_SOURCE, headers: serviceWorkerHeaders() },
    ]
  },
  async redirects() {
    return LANGUAGE_CODES.flatMap((lang) => {
      const prefix = lang === DEFAULT_LANGUAGE ? "" : `/${lang}`
      return LEGACY_REDIRECTS.map(({ source, destination }) => ({
        source: `${prefix}${source}`,
        destination: `${prefix}${destination}`,
        permanent: true,
      }))
    })
  },
  async rewrites() {
    const firebaseOrigin = firebaseAuthOrigin()
    const firebaseRewrites = firebaseOrigin
      ? [
          { source: "/__/auth/:path*", destination: `${firebaseOrigin}/__/auth/:path*` },
          { source: "/__/firebase/init.json", destination: `${firebaseOrigin}/__/firebase/init.json` },
        ]
      : []
    return {
      beforeFiles: firebaseRewrites,
      afterFiles: [{ source: `${API_PREFIX}/:path*`, destination: `${target}${API_PREFIX}/:path*` }],
      fallback: [],
    }
  },
  experimental: { proxyTimeout: PROXY_TIMEOUT_MS, globalNotFound: true },
}

export default withNextIntl(config)
