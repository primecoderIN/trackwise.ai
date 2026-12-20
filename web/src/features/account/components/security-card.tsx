// The Settings page's Security card: explains password, Google sign-in, and active device management and opens the
// active auth provider's account security dialog through the provider-agnostic `useAuthRuntime()` hook.

import { Button, Card } from "@primecoderin/fast-ui-react"
import { ShieldCheck } from "lucide-react"
import { useTranslations } from "next-intl"

import { useAuthRuntime } from "@/features/auth"
import { CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/card-parts"

/** Provider-agnostic account security card delegating password, Google link, and active devices to the auth adapter. */
export function SecurityCard() {
  const t = useTranslations("account")
  const auth = useAuthRuntime()

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("security.title")}</CardTitle>
        <CardDescription>{t("security.description")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border/70 bg-muted/25 p-4">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <ShieldCheck className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 space-y-1">
              <p className="text-sm font-medium text-foreground">{t("security.accountTitle")}</p>
              <p className="text-xs text-muted-foreground">{t("security.accountHint")}</p>
            </div>
          </div>
          <Button
            variant="secondary"
            size="small"
            disabled={!auth.configured}
            onClick={() => auth.openAccountSecurity()}
          >
            {t("security.manage")}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
