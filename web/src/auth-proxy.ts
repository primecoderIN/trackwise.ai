// Auth middleware adapter for Next.js 16 `proxy.ts`. Confines `@clerk/nextjs/server` to this single file so
// `proxy.ts` stays focused on routing and can switch auth providers in one place.

import { clerkMiddleware } from "@clerk/nextjs/server"
import type { NextFetchEvent, NextRequest, NextResponse } from "next/server"

type RouteHandler = (request: NextRequest) => NextResponse | Response | Promise<NextResponse | Response>

function isClerkConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim() && process.env.CLERK_SECRET_KEY?.trim())
}

/**
 * Wraps Next.js route handling with the active auth provider's request middleware when its keys are configured.
 * Falls back cleanly to `routeRequest` when keys are unset (e.g., CI builds or unconfigured local checkouts).
 */
export function createAuthProxy(routeRequest: RouteHandler) {
  const clerkProxy = clerkMiddleware((_auth, request) => routeRequest(request))

  return function authProxy(request: NextRequest, event: NextFetchEvent) {
    if (!isClerkConfigured()) return routeRequest(request)
    return clerkProxy(request, event)
  }
}
