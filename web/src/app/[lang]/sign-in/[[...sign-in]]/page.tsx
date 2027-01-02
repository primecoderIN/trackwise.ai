// Localized sign-in catch-all route (`/sign-in` and `/hi/sign-in`, plus provider sub-steps such as SSO callback).
// Dynamic rendering keeps static marketing pages SSG while allowing auth callbacks and `?return_to=` handling.

import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { getTranslations, setRequestLocale } from "next-intl/server"
import { Suspense } from "react"

import { publicPage } from "@/app/_seo/seo"
import { ClientRoot } from "@/app/_shell/client-root"
import { MessageScope } from "@/app/_shell/message-scope"
import { SignInPage } from "@/app/_views/client-pages"
import { BOOT_MESSAGE_NAMESPACES } from "@/i18n/messages"
import { BrandBootLoader } from "@/shared/components/brand-boot-loader"
import { ROUTES } from "@/shared/config/routes"
import { isLanguage } from "@/shared/i18n/languages"

export const dynamic = "force-dynamic"

/** Localized metadata and hreflang alternates for `/sign-in` and `/hi/sign-in`. */
export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params
  if (!isLanguage(lang)) return {}
  const t = await getTranslations({ locale: lang, namespace: "app" })
  return publicPage(t("pages.signIn"), ROUTES.signIn, { lang })
}

/** Localized sign-in route. */
export default async function SignIn({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params
  if (!isLanguage(lang)) notFound()
  const tCommon = await getTranslations({ locale: lang, namespace: "common" })
  setRequestLocale(lang)
  return (
    <MessageScope namespaces={["auth"]} baseline={BOOT_MESSAGE_NAMESPACES}>
      <ClientRoot>
        <Suspense fallback={<BrandBootLoader label={tCommon("ui.loading")} />}>
          <SignInPage />
        </Suspense>
      </ClientRoot>
    </MessageScope>
  )
}
