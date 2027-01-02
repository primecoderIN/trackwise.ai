// App Router loading boundary for workspace routes (`(client)/`). Shows the theme-aware animated bootstrap loader
// while initial workspace shell or route chunks stream in.

import { getTranslations } from "next-intl/server"

import { BrandBootLoader } from "@/shared/components/brand-boot-loader"

/** Server-rendered workspace bootstrap loader matching the user's pre-painted theme and locale. */
export default async function ClientLoading() {
  const t = await getTranslations("common")
  return <BrandBootLoader label={t("ui.loading")} />
}
