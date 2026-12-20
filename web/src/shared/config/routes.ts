// Every page's address, in one place. Part of shared/config, so features can link to a page without importing the app.
// Used by app/_frame/pages.tsx (the menu), app/robots.ts and app/sitemap.ts, the sign-in gate, and internal links.

import { AUTH } from "@/shared/api/contracts.gen"
import { DEFAULT_LANGUAGE, type Language } from "@/shared/i18n/languages"

/** Each page's path. A new page gets its address here, then its route file under app/ and its menu entry. */
export const ROUTES = {
  landing: "/",
  howItWorks: "/how-it-works",
  features: "/features",
  faq: "/faq",
  contact: "/contact",
  privacy: "/privacy-policy",
  terms: "/terms-of-service",
  dashboard: AUTH.dashboardPage,
  expenses: "/expenses",
  budgets: "/budgets",
  splits: "/splits",
  splitsJoin: "/splits/join",
  categories: "/categories",
  reports: "/reports",
  settings: "/settings",
  signIn: AUTH.signInPage,
  signUp: AUTH.signUpPage,
} as const

/** Signed-in unprefixed workspace route prefixes (shared by Next.js proxy.ts and robots.ts). */
export const WORKSPACE_ROUTES = [
  ROUTES.dashboard,
  ROUTES.expenses,
  ROUTES.budgets,
  ROUTES.splits,
  ROUTES.categories,
  ROUTES.reports,
  ROUTES.settings,
] as const

/** Formats a public route path for `language` (omitting prefix for DEFAULT_LANGUAGE, matching `localePrefix: "as-needed"`). */
export function localizedPath(path: string, language: Language): string {
  if (language === DEFAULT_LANGUAGE) return path
  return path === "/" ? `/${language}` : `/${language}${path}`
}
