// Shared theme mode and accent palette definitions built directly on @primecoderin/fast-ui-react's `createTheme` and
// `THEME_STYLE_ID`. The root layouts put `THEME_BOOT_SCRIPT` into <head> so both `data-theme` and `<style id="fast-theme">`
// are in place before first paint, and `DesignSystemProvider` / `applyTheme` manage all runtime updates natively.

import { createTheme, THEME_STYLE_ID, type Theme as FastUiTheme } from "@primecoderin/fast-ui-react"

/** The colour-scheme modes supported by `DesignSystemProvider` (`themeMode`) and `applyThemePreference`. */
export const THEMES = ["light", "dark", "system"] as const
/** One of THEMES. */
export type Theme = (typeof THEMES)[number]
/** Concrete resolved colour scheme (`data-theme` on `<html>`). */
export type ResolvedTheme = "light" | "dark"
/** The theme before anything is chosen (or when the saved choice can't be read): follow the system. */
export const DEFAULT_THEME: Theme = "system"
/** Where the light/dark choice is saved in localStorage (used with `useLocalStorage`). */
export const THEME_STORAGE_KEY = "spendwise-theme"
/** The attribute on <html> that @primecoderin/fast-ui-react switches light/dark colours on. */
export const THEME_ATTRIBUTE = "data-theme"
/** The media query that's true while the operating system is set to dark (used by `THEME_BOOT_SCRIPT`). */
export const PREFERS_DARK_QUERY = "(prefers-color-scheme: dark)"

/** Standard theme accent palettes (default Teal plus five classic high-contrast options). */
export const ACCENTS = ["teal", "blue", "indigo", "emerald", "rose", "amber"] as const
/** One of ACCENTS. */
export type ThemeAccent = (typeof ACCENTS)[number]
/** Default accent matching @primecoderin/fast-ui-react's built-in teal foundation. */
export const DEFAULT_ACCENT: ThemeAccent = "teal"
/** Where the chosen accent colour is saved in localStorage (used with `useLocalStorage`). */
export const ACCENT_STORAGE_KEY = "spendwise-accent"

/** Whether `value` is one of the valid theme modes (`"light"`, `"dark"`, `"system"`). */
export function isTheme(value: unknown): value is Theme {
  return THEMES.some((item) => item === value)
}

/** Whether `value` is one of the curated standard accent palettes. */
export function isAccent(value: unknown): value is ThemeAccent {
  return ACCENTS.some((item) => item === value)
}

/** Plain-string serializer options for `useLocalStorage` so values match `THEME_BOOT_SCRIPT` without JSON quotes. */
export const THEME_STORAGE_OPTIONS = {
  serialize: (value: Theme) => value,
  deserialize: (raw: string): Theme => {
    const trimmed = raw.replace(/^"|"$/g, "")
    return isTheme(trimmed) ? trimmed : DEFAULT_THEME
  },
}

/** Plain-string serializer options for `useLocalStorage` on `ACCENT_STORAGE_KEY`. */
export const ACCENT_STORAGE_OPTIONS = {
  serialize: (value: ThemeAccent) => value,
  deserialize: (raw: string): ThemeAccent => {
    const trimmed = raw.replace(/^"|"$/g, "")
    return isAccent(trimmed) ? trimmed : DEFAULT_ACCENT
  },
}

/** Surface colours for viewport theme-color and manifest backgrounds (matching tokens.css). */
export const LIGHT_SURFACE_COLOR = "#ffffff"
export const DARK_CANVAS_COLOR = "#14171c"

/** Default landing/OG dark hero gradient stops matching `--fast-hero-*` in tokens.css. */
export const BRAND_HERO_GRADIENT = {
  from: "#101d27",
  via: "#123f45",
  to: "#087f7b",
} as const

/** Visual swatch, `createTheme` branding tokens, and Wallet icon colours for one theme accent palette. */
export interface AccentPalette {
  /** Primary brand fill (button background, swatch dot, PWA theme_color). */
  readonly primary: string
  /** Accessible foreground colour on primary fills. */
  readonly onPrimary: string
  /** Brand icon diagonal gradient start colour. */
  readonly iconStart: string
  /** Brand icon diagonal gradient end colour. */
  readonly iconEnd: string
  /** Wallet glyph stroke colour meeting WCAG AA contrast on the badge gradient. */
  readonly iconStroke: string
}

/** Palette metadata for every supported theme accent, shared by `createTheme`, icons, manifest, OG card, and swatches. */
export const ACCENT_PALETTES: Record<ThemeAccent, AccentPalette> = {
  teal: { primary: "#00c5c1", onPrimary: "#111827", iconStart: "#00c5c1", iconEnd: "#00977a", iconStroke: "#111827" },
  blue: { primary: "#2563eb", onPrimary: "#ffffff", iconStart: "#3b82f6", iconEnd: "#1d4ed8", iconStroke: "#ffffff" },
  indigo: { primary: "#4f46e5", onPrimary: "#ffffff", iconStart: "#6366f1", iconEnd: "#3730a3", iconStroke: "#ffffff" },
  emerald: {
    primary: "#047857",
    onPrimary: "#ffffff",
    iconStart: "#10b981",
    iconEnd: "#047857",
    iconStroke: "#ffffff",
  },
  rose: { primary: "#e11d48", onPrimary: "#ffffff", iconStart: "#f43f5e", iconEnd: "#be123c", iconStroke: "#ffffff" },
  amber: { primary: "#f59e0b", onPrimary: "#111827", iconStart: "#fbbf24", iconEnd: "#d97706", iconStroke: "#111827" },
}

/** Default brand icon and manifest palette (Teal, matching the website's default theme). */
export const DEFAULT_BRAND_PALETTE: AccentPalette = ACCENT_PALETTES[DEFAULT_ACCENT]

/** Pre-built @primecoderin/fast-ui-react `Theme` objects (`null` for default Teal, which uses tokens.css natively). */
export const ACCENT_THEMES: Readonly<Record<ThemeAccent, FastUiTheme | null>> = {
  teal: null,
  blue: createTheme({
    branding: { primary: ACCENT_PALETTES.blue.primary, onPrimary: ACCENT_PALETTES.blue.onPrimary },
    tokens: { "hero-from": "#0f172a", "hero-via": "#172554", "hero-to": "#1d4ed8" },
  }),
  indigo: createTheme({
    branding: { primary: ACCENT_PALETTES.indigo.primary, onPrimary: ACCENT_PALETTES.indigo.onPrimary },
    tokens: { "hero-from": "#0f172a", "hero-via": "#1e1b4b", "hero-to": "#4338ca" },
  }),
  emerald: createTheme({
    branding: { primary: ACCENT_PALETTES.emerald.primary, onPrimary: ACCENT_PALETTES.emerald.onPrimary },
    tokens: { "hero-from": "#0c1f1a", "hero-via": "#064e3b", "hero-to": "#047857" },
    dark: { primary: "#10b981", "on-primary": "#111827" },
  }),
  rose: createTheme({
    branding: { primary: ACCENT_PALETTES.rose.primary, onPrimary: ACCENT_PALETTES.rose.onPrimary },
    tokens: { "hero-from": "#1f1218", "hero-via": "#4c0519", "hero-to": "#be123c" },
  }),
  amber: createTheme({
    branding: { primary: ACCENT_PALETTES.amber.primary, onPrimary: ACCENT_PALETTES.amber.onPrimary },
    tokens: { "hero-from": "#1f1810", "hero-via": "#451a03", "hero-to": "#b45309" },
  }),
}

/** Resolves the `FastUiTheme` currently written in `<style id="fast-theme">` (seeded by `THEME_BOOT_SCRIPT`). */
export function readBootFastTheme(): FastUiTheme | undefined {
  if (typeof document === "undefined") return undefined
  const css = document.getElementById(THEME_STYLE_ID)?.textContent
  if (!css) return undefined
  for (const name of ACCENTS) {
    const candidate = ACCENT_THEMES[name]
    if (candidate && candidate.css === css) return candidate
  }
  return undefined
}

/** Reads the concrete `"light"` or `"dark"` `data-theme` stamped on `<html>` by `THEME_BOOT_SCRIPT`. */
export function readBootThemeMode(): ResolvedTheme | null {
  if (typeof document === "undefined") return null
  const current = document.documentElement.getAttribute(THEME_ATTRIBUTE)
  return current === "dark" || current === "light" ? current : null
}

const ACCENT_BOOT_CSS: Readonly<Record<string, string>> = Object.fromEntries(
  ACCENTS.flatMap((name) => {
    const built = ACCENT_THEMES[name]
    return built ? [[name, built.css]] : []
  }),
)

/**
 * A script that runs in <head> before first paint so neither dark mode nor a chosen accent colour flashes first.
 * Writes `createTheme`'s CSS into `<style id="fast-theme">`, which `DesignSystemProvider` updates in place on mount.
 */
export const THEME_BOOT_SCRIPT = `try {
  const root = document.documentElement
  const rawTheme = (localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)}) || "").replace(/^"|"$/g, "")
  const theme = ${JSON.stringify(THEMES)}.includes(rawTheme) ? rawTheme : ${JSON.stringify(DEFAULT_THEME)}
  const dark = theme === "dark" || (theme === "system" && matchMedia(${JSON.stringify(PREFERS_DARK_QUERY)}).matches)
  root.setAttribute(${JSON.stringify(THEME_ATTRIBUTE)}, dark ? "dark" : "light")
  const rawAccent = (localStorage.getItem(${JSON.stringify(ACCENT_STORAGE_KEY)}) || "").replace(/^"|"$/g, "")
  const css = (${JSON.stringify(ACCENT_BOOT_CSS)})[rawAccent]
  if (css) {
    let style = document.getElementById(${JSON.stringify(THEME_STYLE_ID)})
    if (!style) {
      style = document.createElement("style")
      style.id = ${JSON.stringify(THEME_STYLE_ID)}
      document.head.append(style)
    }
    style.textContent = css
  }
} catch {}`
