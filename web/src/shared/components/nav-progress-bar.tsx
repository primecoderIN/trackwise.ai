"use client"

// Horizontal animated progress bar attached flush beneath a top navbar when a route transition takes longer than
// a brief grace delay. Instant cached transitions never flash the bar.

import { usePathname } from "next/navigation"
import { useCallback, useEffect, useRef, useState } from "react"

import { NAV_START_EVENT } from "@/shared/lib/navigation-progress"

const SHOW_DELAY_MS = 140
const FADE_OUT_MS = 180
const SAFETY_TIMEOUT_MS = 8000

type LoaderStatus = "idle" | "loading" | "finishing"

function isNavigatingAnchor(event: MouseEvent): boolean {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  ) {
    return false
  }
  const anchor = event.target instanceof Element ? event.target.closest("a[href]") : null
  if (!(anchor instanceof HTMLAnchorElement) || anchor.hasAttribute("download")) return false
  const target = anchor.getAttribute("target")
  if (target && target !== "_self") return false

  try {
    const nextUrl = new URL(anchor.href, window.location.href)
    if (nextUrl.origin !== window.location.origin) return false
    return nextUrl.pathname !== window.location.pathname || nextUrl.search !== window.location.search
  } catch {
    return false
  }
}

/** Subtle left-to-right progress indicator shown beneath the navbar only when navigation takes noticeable time. */
export function NavProgressBar() {
  const pathname = usePathname()
  const [status, setStatus] = useState<LoaderStatus>("idle")
  const lastPathnameRef = useRef(pathname)
  const delayTimerRef = useRef<number | null>(null)
  const hideTimerRef = useRef<number | null>(null)
  const safetyTimerRef = useRef<number | null>(null)

  const clearTimers = useCallback(() => {
    for (const timer of [delayTimerRef.current, hideTimerRef.current, safetyTimerRef.current]) {
      if (timer !== null) window.clearTimeout(timer)
    }
    delayTimerRef.current = null
    hideTimerRef.current = null
    safetyTimerRef.current = null
  }, [])

  const startLoading = useCallback(() => {
    clearTimers()
    delayTimerRef.current = window.setTimeout(() => {
      setStatus("loading")
      safetyTimerRef.current = window.setTimeout(() => setStatus("idle"), SAFETY_TIMEOUT_MS)
    }, SHOW_DELAY_MS)
  }, [clearTimers])

  useEffect(() => {
    function handleClick(event: MouseEvent) {
      if (isNavigatingAnchor(event)) startLoading()
    }
    document.addEventListener("click", handleClick, true)
    window.addEventListener("popstate", startLoading)
    window.addEventListener(NAV_START_EVENT, startLoading)
    return () => {
      document.removeEventListener("click", handleClick, true)
      window.removeEventListener("popstate", startLoading)
      window.removeEventListener(NAV_START_EVENT, startLoading)
      clearTimers()
    }
  }, [startLoading, clearTimers])

  useEffect(() => {
    if (lastPathnameRef.current === pathname) return
    lastPathnameRef.current = pathname
    clearTimers()
    setStatus((current) => {
      if (current === "idle") return "idle"
      hideTimerRef.current = window.setTimeout(() => setStatus("idle"), FADE_OUT_MS)
      return "finishing"
    })
  }, [pathname, clearTimers])

  if (status === "idle") return null

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-x-0 bottom-0 z-50 h-0.5 overflow-hidden bg-primary/15 transition-opacity duration-200 ${
        status === "finishing" ? "opacity-0" : "opacity-100"
      }`}
    >
      <div className="nav-loader-bar absolute inset-y-0 left-0 w-2/5 rounded-r-full bg-linear-to-r from-primary/65 via-primary to-primary-hover" />
      <div className="nav-loader-bar-trail absolute inset-y-0 left-0 w-1/3 rounded-r-full bg-linear-to-r from-transparent via-primary to-primary-hover" />
    </div>
  )
}
