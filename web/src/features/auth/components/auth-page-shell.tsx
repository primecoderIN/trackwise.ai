// Shared layout shell for the localized sign-in and sign-up pages: calm brand header, top-right language/theme
// controls, auth provider widget slot (or honest unconfigured notice), privacy note, and public/legal links.

import { Card } from "@primecoderin/fast-ui-react"
import { ShieldCheck, Wallet } from "lucide-react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import type { ReactNode } from "react"

import { CardContent, CardDescription, CardHeader } from "@/shared/components/card-parts"
import { APP_NAME } from "@/shared/config/app"
import { localizedPath, ROUTES } from "@/shared/config/routes"
import { LanguageMenu, useLanguage } from "@/shared/i18n"
import { ModeToggle } from "@/shared/theme"

import { useAuthRuntime } from "../provider-contract"

interface AuthPageShellProps {
  title: string
  description: string
  children: ReactNode
}

/** Shared centered frame for authentication pages, keeping all branding and public navigation provider-agnostic. */
export function AuthPageShell({ title, description, children }: AuthPageShellProps) {
  const t = useTranslations("auth")
  const { language } = useLanguage()
  const auth = useAuthRuntime()

  return (
    <main className="relative flex min-h-svh flex-col items-center justify-center overflow-hidden bg-[radial-gradient(ellipse_at_top,color-mix(in_oklch,var(--primary)_11%,transparent),transparent_60%)] px-4 pt-16 pb-8 sm:py-12">
      <div className="absolute top-4 right-4 flex items-center gap-1">
        <LanguageMenu />
        <ModeToggle />
      </div>

      <div className="flex w-full max-w-md flex-col items-center gap-6">
        <div className="flex flex-col items-center text-center">
          <span className="mb-3 flex size-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-indigo-700 text-white shadow-sm">
            <Wallet aria-hidden className="size-5" />
          </span>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">{title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        </div>

        {auth.configured ? (
          <div className="flex w-full justify-center">{children}</div>
        ) : (
          <Card className="w-full shadow-md">
            <CardHeader className="items-center text-center">
              <h2 className="text-base font-semibold text-foreground">{t("unconfigured.title")}</h2>
              <CardDescription>{t("unconfigured.description", { app: APP_NAME })}</CardDescription>
            </CardHeader>
            <CardContent className="text-center text-xs text-muted-foreground">{t("unconfigured.hint")}</CardContent>
          </Card>
        )}

        <p className="inline-flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground">
          <ShieldCheck className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
          <span>{t("signIn.privacyNote")}</span>
        </p>

        <nav
          aria-label={t("signIn.linksLabel")}
          className="flex flex-wrap justify-center gap-x-4 gap-y-2 text-xs text-muted-foreground"
        >
          <Link href={localizedPath(ROUTES.landing, language)} className="transition-colors hover:text-foreground">
            {t("signIn.home")}
          </Link>
          <Link href={localizedPath(ROUTES.howItWorks, language)} className="transition-colors hover:text-foreground">
            {t("signIn.howItWorks")}
          </Link>
          <Link href={localizedPath(ROUTES.features, language)} className="transition-colors hover:text-foreground">
            {t("signIn.features")}
          </Link>
          <Link href={localizedPath(ROUTES.faq, language)} className="transition-colors hover:text-foreground">
            {t("signIn.faq")}
          </Link>
          <Link href={localizedPath(ROUTES.contact, language)} className="transition-colors hover:text-foreground">
            {t("signIn.contact")}
          </Link>
          <Link href={localizedPath(ROUTES.privacy, language)} className="transition-colors hover:text-foreground">
            {t("signIn.privacy")}
          </Link>
          <Link href={localizedPath(ROUTES.terms, language)} className="transition-colors hover:text-foreground">
            {t("signIn.terms")}
          </Link>
        </nav>
      </div>
    </main>
  )
}
