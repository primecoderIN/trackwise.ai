// Full-window auth state screens shown by AuthGate: checking session, network check failure, and access denied
// (when the external auth provider is signed in but the backend refused the session with 401). Part of auth.

import { Button } from "@primecoderin/fast-ui-react"
import { LoaderCircle, LogOut, RefreshCw, ShieldAlert } from "lucide-react"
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
      <div className="flex w-full max-w-md flex-col items-center gap-4 rounded-2xl border border-border bg-card p-6 text-center shadow-sm">
        <span className="flex size-11 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
          <ShieldAlert className="size-5" aria-hidden="true" />
        </span>
        <div className="space-y-1.5">
          <h1 className="text-lg font-semibold text-foreground">{t("session.accessDeniedTitle")}</h1>
          <p className="text-sm text-muted-foreground">{t("session.accessDeniedBody", { app: APP_NAME })}</p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          <Button variant="secondary" size="small" onClick={onRetry} disabled={retrying}>
            <RefreshCw className="size-3.5" aria-hidden="true" />
            <span>{t("session.retry")}</span>
          </Button>
          <Button variant="primary" size="small" onClick={onSignOut}>
            <LogOut className="size-3.5" aria-hidden="true" />
            <span>{t("userMenu.signOut")}</span>
          </Button>
        </div>
      </div>
    </main>
  )
}
