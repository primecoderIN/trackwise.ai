// The theme's public face: light, dark, or follow the system. Part of shared/ (it knows no feature). The app uses
// ThemeProvider and ThemePersistGuard (app/_shell/providers.tsx) and ModeToggle (sidebar & sign-in); useTheme reads
// or changes the theme from any component. Public routes import apply-theme, theme-icon, and theme-constants directly.

export { ModeToggle } from "./mode-toggle"
export { useTheme, type ResolvedTheme, type Theme } from "./theme-context"
export { ThemePersistGuard, ThemeProvider } from "./theme-provider"
