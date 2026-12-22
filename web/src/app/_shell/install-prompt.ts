"use client"

// Captures Chromium's `beforeinstallprompt` event across routes and exposes a React hook for installing the PWA
// natively on Android/desktop or displaying iOS Home Screen instructions when not already running standalone (D230).
// Part of app/_shell/.

import { useCallback, useSyncExternalStore } from "react"

interface InstallChoiceResult {
  outcome: "accepted" | "dismissed"
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  readonly userChoice: Promise<InstallChoiceResult>
}

/** How the current browser supports installing trackwise.ai as an app. */
export type InstallPromptMode = "native" | "ios" | "hidden"

/** Current install capability and trigger callback returned by `useInstallApp()`. */
export interface InstallAppState {
  mode: InstallPromptMode
  triggerInstall: () => Promise<boolean>
}

const STANDALONE_QUERY = "(display-mode: standalone)"
const NOOP_SUBSCRIBE = () => () => {}

let deferredPrompt: BeforeInstallPromptEvent | null = null
const promptListeners = new Set<() => void>()

function emitPromptChange() {
  for (const listener of promptListeners) listener()
}

function subscribePrompt(listener: () => void): () => void {
  promptListeners.add(listener)
  return () => {
    promptListeners.delete(listener)
  }
}

function isBeforeInstallPromptEvent(event: Event): event is BeforeInstallPromptEvent {
  return "prompt" in event && typeof event.prompt === "function" && "userChoice" in event
}

function isIosStandaloneNavigator(nav: Navigator): boolean {
  return Reflect.get(nav, "standalone") === true
}

function detectStandalone(): boolean {
  if (typeof window === "undefined") return false
  return window.matchMedia(STANDALONE_QUERY).matches || isIosStandaloneNavigator(navigator)
}

function subscribeStandalone(onChange: () => void): () => void {
  const mql = window.matchMedia(STANDALONE_QUERY)
  mql.addEventListener("change", onChange)
  return () => mql.removeEventListener("change", onChange)
}

function detectIosBrowser(): boolean {
  if (typeof navigator === "undefined") return false
  const ua = navigator.userAgent
  if (/iPhone|iPad|iPod/i.test(ua)) return true
  return navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1
}

/**
 * Attach window listeners for `beforeinstallprompt` and `appinstalled`. Mounted once by `PwaRegistrar` in root
 * layouts so the install event is never missed during client navigation to `/dashboard`.
 */
export function initInstallPromptListener(): () => void {
  if (typeof window === "undefined") return () => {}

  function handleBeforeInstallPrompt(event: Event) {
    if (!isBeforeInstallPromptEvent(event)) return
    event.preventDefault()
    deferredPrompt = event
    emitPromptChange()
  }

  function handleAppInstalled() {
    deferredPrompt = null
    emitPromptChange()
  }

  window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt)
  window.addEventListener("appinstalled", handleAppInstalled)
  return () => {
    window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt)
    window.removeEventListener("appinstalled", handleAppInstalled)
  }
}

/**
 * Subscribe to the app's PWA install state: `"native"` when Chromium offers a one-tap install prompt, `"ios"` on
 * non-standalone iOS browsers, and `"hidden"` once installed or when install prompting isn't available.
 */
export function useInstallApp(): InstallAppState {
  const promptEvent = useSyncExternalStore(
    subscribePrompt,
    () => deferredPrompt,
    () => null,
  )
  const standalone = useSyncExternalStore(subscribeStandalone, detectStandalone, () => true)
  const isIos = useSyncExternalStore(NOOP_SUBSCRIBE, detectIosBrowser, () => false)

  const triggerInstall = useCallback(async (): Promise<boolean> => {
    const active = deferredPrompt
    if (!active) return false
    deferredPrompt = null
    emitPromptChange()
    try {
      await active.prompt()
      const choice = await active.userChoice
      return choice.outcome === "accepted"
    } catch {
      return false
    }
  }, [])

  if (standalone) return { mode: "hidden", triggerInstall }
  if (promptEvent) return { mode: "native", triggerInstall }
  if (isIos) return { mode: "ios", triggerInstall }
  return { mode: "hidden", triggerInstall }
}
