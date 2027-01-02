// The "New token" button and its dialog: supports standalone rendering in Settings > Developer as well as
// pre-filled external opening from the AI assistant's UI effect bridge.

import { Button, Dialog } from "@primecoderin/fast-ui-react"
import { Plus } from "lucide-react"
import { useTranslations } from "next-intl"
import { useState, type FormEvent } from "react"

import { toast } from "@/shared/lib/toast"
import { useMessageOf } from "@/shared/lib/use-message-of"

import type { NewAccessToken } from "../../api"
import { useCreateAccessToken } from "../../queries"
import { BLANK_TOKEN, isComplete, isTokenLifetime } from "../../token-form"
import { TokenCreated } from "./token-created"
import { TokenFields } from "./token-fields"

const FORM_ID = "create-token-form"

interface CreateTokenDialogProps {
  externalOpen?: boolean
  onExternalOpenChange?: (open: boolean) => void
  initialName?: string
  initialLifetimeDays?: number
  hideTrigger?: boolean
}

function buildInitialDraft(initialName?: string, initialLifetimeDays?: number): NewAccessToken {
  const lifetime =
    typeof initialLifetimeDays === "number" && isTokenLifetime(initialLifetimeDays)
      ? initialLifetimeDays
      : BLANK_TOKEN.lifetime_days
  return { name: initialName ?? "", lifetime_days: lifetime }
}

/** Personal Access Token creation dialog; keeps the newly minted secret strictly in transient dialog state. */
export function CreateTokenDialog({
  externalOpen,
  onExternalOpenChange,
  initialName,
  initialLifetimeDays,
  hideTrigger = false,
}: CreateTokenDialogProps = {}) {
  const t = useTranslations("account")
  const tCommon = useTranslations("common")
  const messageOf = useMessageOf()
  const [internalOpen, setInternalOpen] = useState(false)
  const [draft, setDraft] = useState<NewAccessToken>(() => buildInitialDraft(initialName, initialLifetimeDays))
  const [token, setToken] = useState<string | null>(null)
  const create = useCreateAccessToken()

  const controlled = externalOpen !== undefined
  const open = controlled ? externalOpen : internalOpen

  function setOpenState(next: boolean) {
    if (controlled) onExternalOpenChange?.(next)
    else setInternalOpen(next)
  }

  function close() {
    setOpenState(false)
    setDraft(BLANK_TOKEN)
    setToken(null)
    create.reset()
  }

  function handleOpenChange(next: boolean) {
    if (next) {
      setOpenState(true)
      return
    }
    if (token !== null || create.isPending) return
    close()
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (create.isPending || !draft.name.trim()) return
    create.mutate(
      { ...draft, name: draft.name.trim() },
      { onSuccess: (created) => setToken(created.token), onError: (error) => toast.error(messageOf(error)) },
    )
  }

  const actions =
    token !== null ? (
      <Button variant="primary" onClick={close}>
        {t("newToken.done")}
      </Button>
    ) : (
      <>
        <Button variant="secondary" onClick={close} disabled={create.isPending}>
          {t("actions.cancel")}
        </Button>
        <Button
          variant="primary"
          type="submit"
          form={FORM_ID}
          disabled={!isComplete(draft)}
          isLoading={create.isPending}
        >
          {create.isPending ? t("newToken.creating") : t("newToken.create")}
        </Button>
      </>
    )

  return (
    <>
      {!hideTrigger && (
        <Button variant="primary" size="small" icon={<Plus />} onClick={() => setOpenState(true)}>
          {t("tokens.create")}
        </Button>
      )}
      <Dialog
        open={open}
        onOpenChange={handleOpenChange}
        modalType={token !== null || create.isPending ? "alert" : "modal"}
        size="narrow"
        title={token !== null ? t("newToken.createdTitle") : t("newToken.title")}
        description={token !== null ? t("newToken.createdDescription") : t("newToken.description")}
        closeLabel={token === null && !create.isPending ? tCommon("ui.close") : undefined}
        actions={actions}
      >
        {token !== null ? (
          <TokenCreated token={token} />
        ) : (
          <TokenFields formId={FORM_ID} draft={draft} onChange={setDraft} onSubmit={handleSubmit} />
        )}
      </Dialog>
    </>
  )
}
