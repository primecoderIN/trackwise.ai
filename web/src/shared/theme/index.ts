// The theme's public face: light, dark, or follow the system, plus 6 standard brand accent colours. Part of shared/
// (it knows no feature). The app uses ThemeProvider and ThemePersistGuard (app/_shell/providers.tsx) and ModeToggle
// (sidebar & sign-in); useTheme reads or changes both mode and colour from any component.

export {
  BRAND_MARK_ARROW_PATH,
  BRAND_MARK_PATHS,
  BRAND_MARK_PULSE_PATH,
  BRAND_MARK_SPARK_PATH,
  BRAND_MARK_STROKES,
  BRAND_MARK_VIEWBOX,
  renderBrandBadgeSvg,
  renderBrandMarkSvgInner,
} from "./brand-mark"
export { ModeToggle, ThemeSwitcherMenu } from "./mode-toggle"
export { ACCENT_PALETTES, ACCENTS } from "./theme-constants"
export { useTheme, type ResolvedTheme, type Theme, type ThemeAccent } from "./theme-context"
export { ThemePersistGuard, ThemeProvider } from "./theme-provider"
