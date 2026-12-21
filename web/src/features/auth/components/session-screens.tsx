// Full-window auth state screens shown by AuthGate: checking session, network check failure, and access denied
// (rendered with fast-ui Result when the external auth provider is signed in but the backend refused with 401).

import { Button, Result } from "@primecoderin/fast-ui-react"
import { LoaderCircle, LogOut, RefreshCw } from "lucide-react"
import { useTranslations } from "next-intl"

import { SectionError } from "@/shared/components/section-error"
import { APP_NAME } from "@/shared/config/app"

/** Spinner while auth state is loading or a redirect/reload is in progress. */
export function SessionChecking() {
  const t = useTranslations("auth")
  return (
    <output className="flex min-h-svh items-center justify-center text-muted-foreground">
      <LoaderCircle aria-hidden className="size-6 animate-spin" />
      <span className="sr-only">{t("session.checking")}</span>
    </output>
  )
}

interface SessionCheckFailedProps {
  message: string
  onRetry: () => void
  retrying: boolean
}

/** Backend could not be reached to confirm the session; lets the user retry. */
export function SessionCheckFailed({ message, onRetry, retrying }: SessionCheckFailedProps) {
  const t = useTranslations("auth")
  return (
    <div className="flex min-h-svh items-center justify-center p-4">
      <div className="w-full max-w-md">
        <SectionError title={t("session.checkFailed")} message={message} onRetry={onRetry} retrying={retrying} />
      </div>
    </div>
  )
}

interface SessionAccessDeniedProps {
  onRetry: () => void
  onSignOut: () => void
  retrying: boolean
}

/**
 * Shown when the auth provider has an active session but the backend answered 401 (e.g., disabled account, missing
 * required role, or unconfigured backend keys). Prevents an infinite redirect loop between `/dashboard` and `/sign-in`.
 */
export function SessionAccessDenied({ onRetry, onSignOut, retrying }: SessionAccessDeniedProps) {
  const t = useTranslations("auth")
  return (
    <main className="flex min-h-svh items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-sm">
        <Result
          status="forbidden"
          headingLevel="h1"
          title={t("session.accessDeniedTitle")}
          description={t("session.accessDeniedBody", { app: APP_NAME })}
          actions={
            <>
              <Button variant="secondary" size="small" icon={<RefreshCw />} onClick={onRetry} disabled={retrying}>
                {t("session.retry")}
              </Button>
              <Button variant="primary" size="small" icon={<LogOut />} onClick={onSignOut}>
                {t("userMenu.signOut")}
              </Button>
            </>
          }
        />
      </div>
    </main>
  )
}
