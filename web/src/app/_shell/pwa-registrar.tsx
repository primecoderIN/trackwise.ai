"use client"

// Registers the privacy-safe root service worker (`/sw.js`) and captures the browser's `beforeinstallprompt` event in
// secure contexts so the installed PWA offers clean offline fallback and one-tap installation (D230). Part of
// app/_shell/.

import { useEffect } from "react"

import { initInstallPromptListener } from "./install-prompt"

const SERVICE_WORKER_URL = "/sw.js"

/** Silent client mount hook that registers `/sw.js` on secure origins and listens for PWA install prompts. */
export function PwaRegistrar() {
  useEffect(() => {
    const cleanupInstall = initInstallPromptListener()
    if (typeof window !== "undefined" && window.isSecureContext && "serviceWorker" in navigator) {
      void navigator.serviceWorker.register(SERVICE_WORKER_URL, { scope: "/", updateViaCache: "none" }).catch(() => {
        // Browsers in strict private mode may reject service worker registration; ignore silently.
      })
    }
    return cleanupInstall
  }, [])

  return null
}
