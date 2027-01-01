// Web App Manifest (`/manifest.webmanifest`) served by Next.js App Router for mobile/desktop PWA installation (D230).

import type { MetadataRoute } from "next"

import { APP_DESCRIPTION, APP_NAME } from "@/shared/config/app"
import { ROUTES } from "@/shared/config/routes"
import { DEFAULT_BRAND_PALETTE, LIGHT_SURFACE_COLOR } from "@/shared/theme/theme-constants"

const BRAND_BACKGROUND = LIGHT_SURFACE_COLOR
const BRAND_THEME = DEFAULT_BRAND_PALETTE.primary

/** Web App Manifest declaring trackwise.ai's standalone app shell, required PNG/maskable icon sizes, and shortcuts. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: ROUTES.dashboard,
    name: `${APP_NAME} — AI Expense Tracker`,
    short_name: APP_NAME,
    description: APP_DESCRIPTION,
    start_url: ROUTES.dashboard,
    scope: "/",
    display: "standalone",
    background_color: BRAND_BACKGROUND,
    theme_color: BRAND_THEME,
    categories: ["finance", "productivity"],
    icons: [
      { src: "/favicon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icon/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon/maskable-192", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icon/maskable-512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      {
        name: "Add Expense",
        short_name: "Add",
        url: `${ROUTES.expenses}?add=1`,
        icons: [{ src: "/icon/192", sizes: "192x192", type: "image/png" }],
      },
      {
        name: "Splits",
        short_name: "Splits",
        url: ROUTES.splits,
        icons: [{ src: "/icon/192", sizes: "192x192", type: "image/png" }],
      },
      {
        name: "Budgets",
        short_name: "Budgets",
        url: ROUTES.budgets,
        icons: [{ src: "/icon/192", sizes: "192x192", type: "image/png" }],
      },
    ],
  }
}
