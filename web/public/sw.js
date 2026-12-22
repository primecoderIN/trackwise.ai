// Privacy-safe Service Worker for trackwise.ai (D230).
// Precaches only the static offline fallback page and SVG icon so opening the installed PWA without a network
// connection shows a clean offline state. Never caches API responses, MCP endpoints, auth flows, or user pages
// (preserving D192 session boundaries and D193 Cache-Control: no-store).

const OFFLINE_CACHE = "trackwise-offline-v1"
const OFFLINE_URL = "/offline.html"
const PRECACHE_URLS = [OFFLINE_URL, "/favicon.svg"]
const BYPASS_PREFIXES = ["/api/", "/mcp/", "/__/"]

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(OFFLINE_CACHE)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== OFFLINE_CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener("fetch", (event) => {
  const { request } = event
  if (request.mode !== "navigate" || request.method !== "GET") return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  if (BYPASS_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) return

  event.respondWith(
    fetch(request).catch(async () => {
      const cached = await caches.match(OFFLINE_URL)
      return cached ?? Response.error()
    }),
  )
})

