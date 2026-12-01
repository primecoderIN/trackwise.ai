// Pure DOM theme application and persistence helpers shared by ThemeProvider and PublicThemeToggle. Part of
// shared/theme (knows no React or feature). Freezes CSS transitions across the DOM tree via a root attribute (no
// runtime <style> injection and no forced synchronous layout) so every element switches in lockstep.

import {
  DEFAULT_THEME,
  PREFERS_DARK_QUERY,
  REDUCED_MOTION_QUERY,
  THEME_ATTRIBUTE,
  THEME_STORAGE_KEY,
  THEME_SWITCHING_ATTRIBUTE,
  THEMES,
  type Theme,
} from "./theme-constants"

/** Concrete colour scheme written to `<html data-theme="...">`. */
export type ResolvedTheme = "light" | "dark"

/** Options for `applyResolvedTheme`. */
export interface ApplyThemeOptions {
  /** Called right after `data-theme` updates (`inViewTransition` is true inside `document.startViewTransition`). */
  onUpdate?: (inViewTransition: boolean) => void
  /** Set `false` to swap immediately without a View Transition cross-fade. */
  animate?: boolean
}

// Monotonic counter so a stale transition's cleanup never clears `data-theme-switching` during a newer switch.
let switchGeneration = 0
// Currently playing View Transition, tracked so rapid repeated toggles skip cleanly instead of stuttering.
let activeTransition: ViewTransition | null = null
// In-memory fallback shared across public and workspace routes when browser storage is blocked.
let memoryTheme: Theme | null = null

/** Whether `value` is one of the valid theme preferences (`"light"`, `"dark"`, `"system"`). */
export function isTheme(value: unknown): value is Theme {
  return THEMES.some((theme) => theme === value)
}

/** Reads the saved theme preference from localStorage, falling back to memory or `DEFAULT_THEME` when unavailable. */
export function readSavedTheme(): Theme {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY)
    if (isTheme(saved)) return saved
  } catch {
    // Storage can be blocked (e.g. strict private browsing): fall back to the in-memory preference for this visit.
  }
  return memoryTheme ?? DEFAULT_THEME
}

/** Persists a chosen theme preference in memory and to localStorage when browser storage is writable. */
export function writeSavedTheme(theme: Theme): void {
  memoryTheme = theme
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme)
  } catch {
    // Not saved (storage blocked), but still applied for this visit.
  }
}

/** Resolves `"light"`, `"dark"`, or `"system"` to the concrete `"light"` or `"dark"` scheme in the browser. */
export function resolveTheme(theme: Theme): ResolvedTheme {
  if (theme !== "system") return theme
  return window.matchMedia(PREFERS_DARK_QUERY).matches ? "dark" : "light"
}

/** Reads the concrete theme currently stamped on `<html>` (seeded by `THEME_BOOT_SCRIPT` before first paint). */
export function readDocumentTheme(): ResolvedTheme | null {
  if (typeof document === "undefined") return null
  const value = document.documentElement.getAttribute(THEME_ATTRIBUTE)
  return value === "dark" || value === "light" ? value : null
}

function canAnimateSwitch(root: HTMLElement): boolean {
  return (
    typeof document.startViewTransition === "function" &&
    !window.matchMedia(REDUCED_MOTION_QUERY).matches &&
    root.hasAttribute(THEME_ATTRIBUTE)
  )
}

function releaseLockAfterPaint(root: HTMLElement, generation: number): void {
  // Two frames guarantee at least one full style/layout/paint pass completes before transitions are re-enabled.
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      if (generation === switchGeneration) {
        root.removeAttribute(THEME_SWITCHING_ATTRIBUTE)
      }
    })
  })
}

function commitDomTheme(root: HTMLElement, next: ResolvedTheme, update?: () => void): void {
  // Keep `data-theme-switching` active through the browser's own capture/paint pass (no forced layout reflow)
  // so every descendant commits its final colours in a single natural style + layout pass without CSS transitions.
  root.setAttribute(THEME_SWITCHING_ATTRIBUTE, "")
  root.setAttribute(THEME_ATTRIBUTE, next)
  update?.()
}

/**
 * Switches `<html data-theme>` to `next` without unsynchronized element transition flicker. Uses a View Transition
 * cross-fade when supported and motion is allowed; switches in a single clean frame on reduced motion or rapid clicks.
 */
export function applyResolvedTheme(next: ResolvedTheme, options?: ApplyThemeOptions): void {
  const root = document.documentElement
  if (root.getAttribute(THEME_ATTRIBUTE) === next) {
    options?.onUpdate?.(false)
    return
  }

  const generation = ++switchGeneration
  const wasAnimating = activeTransition !== null
  if (activeTransition) {
    activeTransition.skipTransition()
    activeTransition = null
  }

  const shouldAnimate = options?.animate !== false && !wasAnimating && canAnimateSwitch(root)
  if (!shouldAnimate) {
    commitDomTheme(root, next, () => options?.onUpdate?.(false))
    releaseLockAfterPaint(root, generation)
    return
  }

  const transition = document.startViewTransition(() => {
    commitDomTheme(root, next, () => options?.onUpdate?.(true))
  })
  activeTransition = transition
  const cleanup = () => {
    if (activeTransition === transition) activeTransition = null
    if (generation === switchGeneration) {
      root.removeAttribute(THEME_SWITCHING_ATTRIBUTE)
    }
  }
  transition.ready.catch(() => undefined)
  transition.finished.then(cleanup, cleanup)
}
