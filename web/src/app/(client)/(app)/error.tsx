"use client"

// Next.js's route error boundary for signed-in pages (app/(client)/(app)/error.tsx). Drawn with fast-ui Result
// offering a retry button and a link back to the Dashboard. Only user-facing messages are shown (messageOf, D180).

import { Button, Card, Result } from "@primecoderin/fast-ui-react"
import { RefreshCw } from "lucide-react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { useEffect } from "react"

import { linkButtonClass } from "@/shared/components/link-button"
import { ROUTES } from "@/shared/config/routes"
import { reportUnexpected } from "@/shared/lib/errors"
import { useMessageOf } from "@/shared/lib/use-message-of"

/** Signed-in route segment error UI: shows fast-ui Result with retry and a way back to the Dashboard. */
export default function SignedInError({ error, retry }: { error: unknown; retry: () => void }) {
  const t = useTranslations("app")
  const tCommon = useTranslations("common")
  const messageOf = useMessageOf()

  useEffect(() => {
    reportUnexpected(error)
  }, [error])

  return (
    <div className="mx-auto max-w-md py-8">
      <Card className="p-6">
        <Result
          status="error"
          headingLevel="h2"
          announce="assertive"
          title={t("errors.page")}
          description={messageOf(error)}
          actions={
            <>
              <Button variant="primary" size="small" icon={<RefreshCw />} onClick={() => retry()}>
                {tCommon("retry.tryAgain")}
              </Button>
              <Link href={ROUTES.dashboard} className={linkButtonClass({ variant: "secondary", size: "small" })}>
                {t("errors.backHome")}
              </Link>
            </>
          }
        />
      </Card>
    </div>
  )
}
