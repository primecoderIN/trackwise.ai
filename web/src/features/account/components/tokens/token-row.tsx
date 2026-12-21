// One row of "Access tokens": token icon tile, name, monospace hint badge, compact lifecycle timestamps, and an
// inline Popconfirm-guarded Revoke button. Part of the account feature (components/tokens/).

import { Button, Popconfirm, StatusBadge, Tag } from "@primecoderin/fast-ui-react"
import { KeyRound } from "lucide-react"
import { useTranslations } from "next-intl"

import { toast } from "@/shared/lib/toast"
import { useFormatters } from "@/shared/lib/use-formatters"
import { useMessageOf } from "@/shared/lib/use-message-of"

import type { AccessToken } from "../../api"
import { useRevokeAccessToken } from "../../queries"

/** One access token row with expiry badge, monospace hint tag, usage timestamps, and Popconfirm Revoke action. */
export function TokenRow({ token }: { token: AccessToken }) {
  const t = useTranslations("account")
  const messageOf = useMessageOf()
  const { formatDateTime } = useFormatters()
  const revoke = useRevokeAccessToken()
  const dates = { created: formatDateTime(token.created_at), expires: formatDateTime(token.expires_at) }

  async function handleRevoke() {
    try {
      await revoke.mutateAsync(token.id)
      toast.success(t("tokens.revoked"))
    } catch (error) {
      toast.error(messageOf(error))
      throw error
    }
  }

  return (
    <li className="flex flex-wrap items-center gap-3.5 py-3.5 first:pt-1 last:pb-1">
      <span
        className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${
          token.expired ? "bg-destructive/10 text-destructive" : "bg-primary/10 text-primary"
        }`}
      >
        <KeyRound aria-hidden="true" className="size-4.5" />
      </span>
      <div className="min-w-0 flex-1 space-y-1 text-xs text-muted-foreground">
        <div className="flex flex-wrap items-center gap-2">
          <span className="truncate text-sm font-semibold text-foreground">{token.name}</span>
          <Tag className="font-mono text-[11px]">{t("tokens.endsWith", { hint: token.hint })}</Tag>
          {token.expired && <StatusBadge tone="error">{t("tokens.expired")}</StatusBadge>}
        </div>
        <p>{t("tokens.dates", dates)}</p>
        <p>
          {token.last_used_at
            ? t("tokens.lastUsed", { when: formatDateTime(token.last_used_at) })
            : t("tokens.neverUsed")}
        </p>
      </div>
      <Popconfirm
        tone="danger"
        title={t("tokens.revokeTitle")}
        description={t("tokens.revokeDescription", { name: token.name })}
        confirmLabel={t("tokens.revoke")}
        cancelLabel={t("actions.cancel")}
        disabled={revoke.isPending}
        onConfirm={handleRevoke}
        trigger={
          <Button
            variant="secondary"
            size="small"
            disabled={revoke.isPending}
            aria-label={t("tokens.revokeLabel", { name: token.name })}
            className="hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
          >
            {t("tokens.revoke")}
          </Button>
        }
      />
    </li>
  )
}
