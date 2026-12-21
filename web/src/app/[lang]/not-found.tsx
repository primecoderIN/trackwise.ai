// Server-rendered 404 page inside `[lang]` routes: reads active translations from next-intl on the server.

import { Card, Result } from "@primecoderin/fast-ui-react"
import Link from "next/link"
import { getTranslations } from "next-intl/server"

import { PublicLink } from "@/i18n/navigation"
import { linkButtonClass } from "@/shared/components/link-button"
import { ROUTES } from "@/shared/config/routes"

/** Localized 404 view for `[lang]` public routes, rendered with fast-ui Result. */
export default async function LocalizedNotFound() {
  const t = await getTranslations("app")

  return (
    <main className="mx-auto flex max-w-md flex-col gap-4 p-6 pt-12">
      <Card className="p-6">
        <Result
          status="not-found"
          headingLevel="h1"
          title={t("notFound.title")}
          description={t("notFound.description")}
          actions={
            <>
              <PublicLink href={ROUTES.landing} className={linkButtonClass({ variant: "primary", size: "small" })}>
                {t("notFound.backLanding")}
              </PublicLink>
              <Link href={ROUTES.dashboard} className={linkButtonClass({ variant: "secondary", size: "small" })}>
                {t("notFound.backHome")}
              </Link>
            </>
          }
        />
      </Card>
    </main>
  )
}
