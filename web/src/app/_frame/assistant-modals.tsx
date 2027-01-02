"use client"

// Modals opened by the AI assistant's UI effect bridge: one-time shared-group invite link copy dialog, join-invite
// token dialog, sign-out confirmation dialog, and iOS PWA install guide. Uses only `app` and `common` namespaces.

import { Button, Dialog, TextField } from "@primecoderin/fast-ui-react"
import { Copy, Smartphone } from "lucide-react"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { useState, type FormEvent } from "react"

import { useAuthRuntime } from "@/features/auth"
import { APP_NAME } from "@/shared/config/app"
import { ROUTES } from "@/shared/config/routes"
import { notifyNavigationStart } from "@/shared/lib/navigation-progress"
import { toast } from "@/shared/lib/toast"

/** Ephemeral one-time invite payload delivered directly to the browser over `UI_EFFECT`. */
export interface EphemeralInviteLink {
  groupName: string
  token: string
}

interface AssistantModalsProps {
  signOutOpen: boolean
  onSignOutOpenChange: (open: boolean) => void
  joinInviteOpen: boolean
  onJoinInviteOpenChange: (open: boolean) => void
  iosInstallOpen: boolean
  onIosInstallOpenChange: (open: boolean) => void
  inviteLink: EphemeralInviteLink | null
  onClearInviteLink: () => void
}

function extractInviteToken(raw: string): string {
  const trimmed = raw.trim()
  const marker = `${ROUTES.splitsJoin}/`
  const idx = trimmed.indexOf(marker)
  if (idx !== -1) {
    return trimmed.slice(idx + marker.length).split(/[?#/\s]/, 1)[0] ?? ""
  }
  return trimmed
}

/** Renders active assistant-triggered workspace dialogs while keeping one-time secrets strictly ephemeral. */
export function AssistantModals({
  signOutOpen,
  onSignOutOpenChange,
  joinInviteOpen,
  onJoinInviteOpenChange,
  iosInstallOpen,
  onIosInstallOpenChange,
  inviteLink,
  onClearInviteLink,
}: AssistantModalsProps) {
  const t = useTranslations("app")
  const tCommon = useTranslations("common")
  const auth = useAuthRuntime()
  const router = useRouter()
  const [joinInput, setJoinInput] = useState("")

  const fullInviteUrl =
    inviteLink && typeof window !== "undefined"
      ? `${window.location.origin}${ROUTES.splitsJoin}/${inviteLink.token}`
      : ""

  function handleJoinSubmit(event: FormEvent) {
    event.preventDefault()
    const token = extractInviteToken(joinInput)
    if (!token) return
    setJoinInput("")
    onJoinInviteOpenChange(false)
    notifyNavigationStart()
    router.push(`${ROUTES.splitsJoin}/${encodeURIComponent(token)}`)
  }

  function handleCopyInvite() {
    if (!fullInviteUrl || typeof navigator === "undefined" || !navigator.clipboard) return
    void navigator.clipboard.writeText(fullInviteUrl).then(() => toast.success(t("assistantUi.inviteCopied")))
  }

  return (
    <>
      <Dialog
        open={signOutOpen}
        onOpenChange={onSignOutOpenChange}
        size="narrow"
        title={t("assistantUi.signOutTitle", { app: APP_NAME })}
        closeLabel={tCommon("ui.close")}
        actions={
          <>
            <Button variant="secondary" onClick={() => onSignOutOpenChange(false)}>
              {t("assistantUi.cancel")}
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                onSignOutOpenChange(false)
                void auth.signOut(ROUTES.signIn)
              }}
            >
              {t("assistantUi.signOutConfirm")}
            </Button>
          </>
        }
      >
        <p className="text-sm text-fg-secondary">{t("assistantUi.signOutDescription")}</p>
      </Dialog>

      <Dialog
        open={inviteLink !== null}
        onOpenChange={(open) => !open && onClearInviteLink()}
        modalType="alert"
        size="narrow"
        title={t("assistantUi.inviteLinkTitle", { group: inviteLink?.groupName ?? "" })}
        description={t("assistantUi.inviteLinkDescription")}
        actions={
          <>
            <Button variant="secondary" icon={<Copy />} onClick={handleCopyInvite}>
              {t("assistantUi.inviteCopy")}
            </Button>
            <Button variant="primary" onClick={onClearInviteLink}>
              {t("assistantUi.inviteDone")}
            </Button>
          </>
        }
      >
        <TextField
          label={t("assistantUi.joinInviteLabel")}
          value={fullInviteUrl}
          onValueChange={() => undefined}
          readOnly
        />
      </Dialog>

      <Dialog
        open={joinInviteOpen}
        onOpenChange={onJoinInviteOpenChange}
        size="narrow"
        title={t("assistantUi.joinInviteTitle")}
        description={t("assistantUi.joinInviteDescription")}
        closeLabel={tCommon("ui.close")}
        actions={
          <>
            <Button variant="secondary" onClick={() => onJoinInviteOpenChange(false)}>
              {t("assistantUi.cancel")}
            </Button>
            <Button variant="primary" type="submit" form="assistant-join-invite-form" disabled={!joinInput.trim()}>
              {t("assistantUi.joinInviteContinue")}
            </Button>
          </>
        }
      >
        <form id="assistant-join-invite-form" onSubmit={handleJoinSubmit} className="grid gap-2">
          <TextField
            label={t("assistantUi.joinInviteLabel")}
            value={joinInput}
            onValueChange={setJoinInput}
            placeholder={t("assistantUi.joinInvitePlaceholder")}
            autoComplete="off"
          />
        </form>
      </Dialog>

      <Dialog
        open={iosInstallOpen}
        onOpenChange={onIosInstallOpenChange}
        size="narrow"
        icon={<Smartphone className="size-4" aria-hidden="true" />}
        title={t("install.title", { app: APP_NAME })}
        description={t("install.description", { app: APP_NAME })}
        closeLabel={tCommon("ui.close")}
        actions={
          <Button variant="primary" onClick={() => onIosInstallOpenChange(false)}>
            {t("install.done")}
          </Button>
        }
      >
        <ol className="list-decimal space-y-2 ps-5 text-sm text-fg-secondary">
          <li>{t("install.iosStep1")}</li>
          <li>{t("install.iosStep2")}</li>
          <li>{t("install.iosStep3")}</li>
        </ol>
      </Dialog>
    </>
  )
}
