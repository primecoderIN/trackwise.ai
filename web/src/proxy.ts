// Next.js 16 Proxy (network boundary) delegating public marketing, sign-in, and sign-up routes to next-intl (`[lang]`),
// passing signed-in unprefixed workspace routes and legacy redirects through, wrapped by the auth proxy adapter.

import type { NextRequest } from "next/server"
import { NextResponse } from "next/server"
import createMiddleware from "next-intl/middleware"

import { createAuthProxy } from "./auth-proxy"
import { routing } from "./i18n/routing"
import { WORKSPACE_ROUTES } from "./shared/config/routes"
import { DEFAULT_LANGUAGE, LANGUAGE_CODES } from "./shared/i18n/languages"

const handleI18nRouting = createMiddleware(routing)

const LEGACY_REDIRECT_PATHS = new Set<string>(
  LANGUAGE_CODES.flatMap((lang) => {
    const prefix = lang === DEFAULT_LANGUAGE ? "" : `/${lang}`
    return [`${prefix}/security`, `${prefix}/privacy`, `${prefix}/terms`]
  }),
)

function isUnprefixedAppPath(pathname: string): boolean {
  return WORKSPACE_ROUTES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))
}

function routeRequest(request: NextRequest) {
  const { pathname } = request.nextUrl
  if (isUnprefixedAppPath(pathname) || LEGACY_REDIRECT_PATHS.has(pathname)) {
    return NextResponse.next()
  }
  return handleI18nRouting(request)
}

/** Routes public and auth paths through next-intl while running the configured auth provider middleware. */
export const proxy = createAuthProxy(routeRequest)

export const config = {
  matcher: [
    "/((?!api|mcp|__|_next|_vercel|opengraph-image|icon|apple-icon|manifest\\.webmanifest|robots\\.txt|sitemap\\.xml|.*\\..*).*)",
  ],
}
