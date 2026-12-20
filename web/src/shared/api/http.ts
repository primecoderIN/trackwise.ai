// The one HTTP client for the trackwise.ai API. Its types are generated from the backend's OpenAPI document
// (schema.gen.ts), so a request or response that doesn't match the API is a compile error. Part of shared/ (it knows
// no feature and no identity vendor): the active auth provider registers a token getter via setAuthTokenProvider().

import createClient from "openapi-fetch"

import { AUTH } from "@/shared/api/contracts.gen"
import type { components, paths } from "@/shared/api/schema.gen"
import { APP_NAME } from "@/shared/config/app"
import commonEn from "@/shared/i18n/common/en"
import { ACCEPT_LANGUAGE, DEFAULT_LANGUAGE, isLanguage, type Language } from "@/shared/i18n/languages"
import {
  formatErrorTemplate,
  isAbort,
  UserFacingError,
  type CommonErrorKey,
  type ErrorTranslation,
  type ErrorTranslationValues,
} from "@/shared/lib/errors"
import { isObject } from "@/shared/lib/guards"

/** The API's data shapes, by their backend names: Schemas["ExpenseRead"], Schemas["CategoryRead"]... */
export type Schemas = components["schemas"]

/** Supplies a fresh bearer session token for authenticated API calls, or null when signed out. */
export type AuthTokenProvider = () => Promise<string | null>

const AUTHORIZATION_HEADER = "Authorization"
const BEARER_PREFIX = "Bearer "

/**
 * The typed client (openapi-fetch): api.GET("/api/v1/expenses", { params, signal }) and so on. No base URL: every
 * call goes to the page's own origin (/api/v1/...), where Next.js's rewrite forwards it to the backend (D184).
 */
export const api = createClient<paths>()

function requestLanguage(): Language {
  const docLang = typeof document !== "undefined" ? document.documentElement.lang : undefined
  return isLanguage(docLang) ? docLang : DEFAULT_LANGUAGE
}

/**
 * Synchronous base headers every API call carries: active language and X-CSRF (D186, D228). Used directly by
 * lightweight same-origin probes and extended with the bearer session token by `requestHeaders()`.
 */
export function apiHeaders(): Record<string, string> {
  return { [ACCEPT_LANGUAGE]: requestLanguage(), [AUTH.csrfHeader]: AUTH.csrfValue }
}

let authTokenProvider: AuthTokenProvider | undefined
let onUnauthorized: (() => void) | undefined

/** Register the active auth provider's fresh session-token getter (called once by the auth feature). */
export function setAuthTokenProvider(provider: AuthTokenProvider | undefined): void {
  authTokenProvider = provider
}

/**
 * Full request headers for authenticated API calls and streams: base `apiHeaders()` plus `Authorization: Bearer <jwt>`
 * whenever the registered auth provider supplies an active session token.
 */
export async function requestHeaders(): Promise<Record<string, string>> {
  const headers = apiHeaders()
  if (!authTokenProvider) return headers
  const token = await authTokenProvider().catch(() => null)
  if (token) headers[AUTHORIZATION_HEADER] = `${BEARER_PREFIX}${token}`
  return headers
}

/** Register the app's handler for unexpected 401 answers (expired or revoked session). */
export function setUnauthorizedHandler(handler: () => void): void {
  onUnauthorized = handler
}

/** Notify the app that an API or stream call answered 401 Unauthorized. */
export function notifyUnauthorized(): void {
  onUnauthorized?.()
}

api.use({
  async onRequest({ request }) {
    for (const [name, value] of Object.entries(await requestHeaders())) request.headers.set(name, value)
    return request
  },
  onResponse({ request, response }) {
    if (response.status === 401 && !new URL(request.url, "http://localhost").pathname.endsWith("/auth/user")) {
      notifyUnauthorized()
    }
    return response
  },
})

const SERVER_ERROR = 500

/**
 * A failed API call. `message` is written for people (the backend's own `detail` or a translated client error key),
 * `status` is the HTTP status (0 when unreachable), and `problemType` is the RFC 9457 `type` if present.
 */
export class ApiError extends UserFacingError {
  readonly status: number
  readonly problemType?: string

  constructor(message: string, status: number, problemType?: string, translation?: ErrorTranslation) {
    super(message, translation)
    this.status = status
    this.problemType = problemType
  }

  static ofText(key: CommonErrorKey, status: number, values: ErrorTranslationValues = {}): ApiError {
    const message = formatErrorTemplate(commonEn.errors[key], values)
    return new ApiError(message, status, undefined, { key, values })
  }

  static fromProblem(body: unknown, status: number): ApiError {
    if (isObject(body) && typeof body.detail === "string" && body.detail.trim() !== "") {
      return new ApiError(body.detail, status, typeof body.type === "string" ? body.type : undefined)
    }
    if (status >= SERVER_ERROR) return unreachableError()
    return ApiError.ofText("requestFailed", status, { status })
  }
}

/** The error when no answer came from the backend (status 0 so queries may still retry once). */
export function unreachableError(): ApiError {
  return ApiError.ofText("unreachable", 0, { app: APP_NAME })
}

interface Outcome<T> {
  data?: T
  error?: unknown
  response: Response
}

async function settle<T>(pending: Promise<Outcome<T>>): Promise<Outcome<T>> {
  let outcome: Outcome<T>
  try {
    outcome = await pending
  } catch (error) {
    if (isAbort(error)) throw error
    throw error instanceof TypeError ? unreachableError() : ApiError.ofText("unreadable", 0)
  }
  if (!outcome.response.ok) throw ApiError.fromProblem(outcome.error, outcome.response.status)
  return outcome
}

/** Awaits a call that answers with data, throwing ApiError on failure or empty body. */
export async function unwrap<T>(pending: Promise<Outcome<T>>): Promise<T> {
  const { data, response } = await settle(pending)
  if (data === undefined) throw ApiError.ofText("emptyAnswer", response.status, { status: response.status })
  return data
}

/** A file the API sent as an attachment: its bytes, and the filename header if present. */
export interface DownloadedFile {
  blob: Blob
  name: string | null
}

const ATTACHMENT_NAME = /filename\*?=(?:UTF-8''|"?)([^";\r\n\\/]+)"?/i

/** Awaits a `parseAs: "blob"` download call, returning bytes and server filename. */
export async function unwrapFile(pending: Promise<Outcome<Blob>>): Promise<DownloadedFile> {
  const blob = await unwrap(pending)
  const { response } = await pending
  const match = ATTACHMENT_NAME.exec(response.headers.get("Content-Disposition") ?? "")
  return { blob, name: match ? match[1] : null }
}

/** Awaits a 204 No Content API call, throwing ApiError on failure. */
export async function unwrapEmpty(pending: Promise<Outcome<unknown>>): Promise<void> {
  await settle(pending)
}
