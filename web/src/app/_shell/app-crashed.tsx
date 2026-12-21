"use client"

// What the outermost error boundary shows when something outside the page and the chat crashes (the sidebar, a
// provider). Part of the app composition (app/). Used by client-root.tsx.

import { Button, Card, Result } from "@primecoderin/fast-ui-react"
import { RefreshCw } from "lucide-react"
import { useTranslations } from "next-intl"

import { APP_NAME } from "@/shared/config/app"
import { useMessageOf } from "@/shared/lib/use-message-of"

/**
 * Say what happened and offer a way back using Result, instead of a blank window. "Try again" reloads the whole
 * window so every provider starts afresh rather than redrawing the same broken tree.
 */
export function AppCrashed({ error }: { error: Error }) {
  const t = useTranslations("app")
  const tCommon = useTranslations("common")
  const messageOf = useMessageOf()
  return (
    <main className="mx-auto flex min-h-svh max-w-md items-center justify-center p-6">
      <Card className="w-full p-6">
        <Result
          status="error"
          headingLevel="h1"
          announce="assertive"
          title={t("errors.app", { app: APP_NAME })}
          description={messageOf(error)}
          actions={
            <Button variant="primary" size="small" icon={<RefreshCw />} onClick={() => window.location.reload()}>
              {tCommon("retry.tryAgain")}
            </Button>
          }
        />
      </Card>
    </main>
  )
}
