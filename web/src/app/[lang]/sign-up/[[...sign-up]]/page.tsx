// Localized sign-up catch-all route (`/sign-up` and `/hi/sign-up`, plus email verification & Google OAuth callback).

import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { getTranslations, setRequestLocale } from "next-intl/server"
import { Suspense } from "react"

import { publicPage } from "@/app/_seo/seo"
import { ClientRoot } from "@/app/_shell/client-root"
import { MessageScope } from "@/app/_shell/message-scope"
import { SignUpPage } from "@/app/_views/client-pages"
import { BOOT_MESSAGE_NAMESPACES } from "@/i18n/messages"
import { BrandBootLoader } from "@/shared/components/brand-boot-loader"
import { ROUTES } from "@/shared/config/routes"
import { isLanguage } from "@/shared/i18n/languages"

export const dynamic = "force-dynamic"

/** Localized metadata and hreflang alternates for `/sign-up` and `/hi/sign-up`. */
export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params
  if (!isLanguage(lang)) return {}
  const t = await getTranslations({ locale: lang, namespace: "app" })
  return publicPage(t("pages.signUp"), ROUTES.signUp, { lang })
}

/** Localized sign-up route. */
export default async function SignUp({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params
  if (!isLanguage(lang)) notFound()
  const tCommon = await getTranslations({ locale: lang, namespace: "common" })
  setRequestLocale(lang)
  return (
    <MessageScope namespaces={["auth"]} baseline={BOOT_MESSAGE_NAMESPACES}>
      <ClientRoot>
        <Suspense fallback={<BrandBootLoader label={tCommon("ui.loading")} />}>
          <SignUpPage />
        </Suspense>
      </ClientRoot>
    </MessageScope>
  )
}
