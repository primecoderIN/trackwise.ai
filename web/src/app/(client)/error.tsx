"use client"

// Root error boundary for the `(client)` workspace group. Catches unexpected errors below `(client)/layout.tsx`.

import { Button, Card, Result } from "@primecoderin/fast-ui-react"
import { RefreshCw } from "lucide-react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { useEffect } from "react"

import { linkButtonClass } from "@/shared/components/link-button"
import { APP_NAME } from "@/shared/config/app"
import { ROUTES } from "@/shared/config/routes"
import { reportUnexpected } from "@/shared/lib/errors"
import { useMessageOf } from "@/shared/lib/use-message-of"

/** Route segment error fallback for workspace routes, rendered with fast-ui Result. */
export default function ClientRouteError({ error, retry }: { error: unknown; retry: () => void }) {
  const tApp = useTranslations("app")
  const tCommon = useTranslations("common")
  const messageOf = useMessageOf()

  useEffect(() => {
    reportUnexpected(error)
  }, [error])

  return (
    <main className="mx-auto flex max-w-md flex-col gap-4 p-6 pt-12">
      <Card className="p-6">
        <Result
          status="error"
          headingLevel="h1"
          announce="assertive"
          title={tApp("errors.app", { app: APP_NAME })}
          description={messageOf(error)}
          actions={
            <>
              <Button variant="primary" size="small" icon={<RefreshCw />} onClick={() => retry()}>
                {tCommon("retry.tryAgain")}
              </Button>
              <Link href={ROUTES.dashboard} className={linkButtonClass({ variant: "secondary", size: "small" })}>
                {tApp("errors.backHome")}
              </Link>
            </>
          }
        />
      </Card>
    </main>
  )
}
