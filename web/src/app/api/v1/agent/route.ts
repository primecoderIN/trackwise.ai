// Streaming same-origin SSE proxy for `POST /api/v1/agent` (D184, D231).
// Kept as a dedicated Node.js App Router Route Handler so Vercel does not buffer or prematurely time out long-lived
// AG-UI Server-Sent Events, while all other `/api/v1/*` routes use `next.config.ts` `afterFiles` rewrites.

import type { NextRequest } from "next/server"

import { API_PREFIX, PROBLEM_JSON } from "@/shared/api/contracts.gen"
import { resolveApiProxyTarget } from "@/shared/config/site"

/** Run on Node.js runtime with Vercel Hobby Fluid Compute's 300 s streaming ceiling. */
export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const maxDuration = 300

const FORWARDED_REQUEST_HEADERS = [
  "accept",
  "accept-language",
  "authorization",
  "content-type",
  "sec-fetch-site",
  "x-csrf",
] as const

const PRIVATE_RESPONSE_HEADERS: ReadonlyArray<readonly [string, string]> = [
  ["Cache-Control", "no-store, no-cache, no-transform"],
  ["Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'"],
  ["Cross-Origin-Resource-Policy", "same-origin"],
  ["Referrer-Policy", "same-origin"],
  ["X-Accel-Buffering", "no"],
  ["X-Content-Type-Options", "nosniff"],
  ["X-Frame-Options", "DENY"],
]

const BAD_GATEWAY_STATUS = 502

function buildUpstreamHeaders(request: NextRequest): Headers {
  const headers = new Headers()
  for (const name of FORWARDED_REQUEST_HEADERS) {
    const value = request.headers.get(name)
    if (value) headers.set(name, value)
  }
  return headers
}

function buildDownstreamHeaders(upstream: Response): Headers {
  const headers = new Headers()
  const contentType = upstream.headers.get("content-type")
  if (contentType) headers.set("Content-Type", contentType)
  const retryAfter = upstream.headers.get("retry-after")
  if (retryAfter) headers.set("Retry-After", retryAfter)
  for (const [name, value] of PRIVATE_RESPONSE_HEADERS) headers.set(name, value)
  return headers
}

function upstreamUnavailableResponse(): Response {
  const headers = new Headers({ "Content-Type": PROBLEM_JSON })
  for (const [name, value] of PRIVATE_RESPONSE_HEADERS) headers.set(name, value)
  return new Response(
    JSON.stringify({
      type: "about:blank",
      title: "Bad gateway",
      status: BAD_GATEWAY_STATUS,
    }),
    { status: BAD_GATEWAY_STATUS, headers },
  )
}

/** Stream `POST /api/v1/agent` straight through from the configured FastAPI backend without buffering. */
export async function POST(request: NextRequest): Promise<Response> {
  const upstreamUrl = `${resolveApiProxyTarget()}${API_PREFIX}/agent`
  try {
    const body = await request.arrayBuffer()
    const upstream = await fetch(upstreamUrl, {
      method: "POST",
      headers: buildUpstreamHeaders(request),
      body,
      signal: request.signal,
      cache: "no-store",
      redirect: "manual",
    })
    return new Response(upstream.body, {
      status: upstream.status,
      headers: buildDownstreamHeaders(upstream),
    })
  } catch {
    return upstreamUnavailableResponse()
  }
}
