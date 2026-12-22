// Auth middleware adapter for Next.js 16 `proxy.ts`. Keeps the proxy composition seam provider-agnostic so swapping
// to an auth vendor that needs request middleware stays confined to this single file. Firebase Auth verifies ID tokens
// directly on the FastAPI backend, so no Next.js server auth middleware or secret key is needed here.

import type { NextFetchEvent, NextRequest, NextResponse } from "next/server"

type RouteHandler = (request: NextRequest) => NextResponse | Response | Promise<NextResponse | Response>

/** Wraps Next.js route handling for the active auth provider (pass-through for Firebase Auth). */
export function createAuthProxy(routeRequest: RouteHandler) {
  return function authProxy(request: NextRequest, _event: NextFetchEvent) {
    return routeRequest(request)
  }
}
