// Main Splits page (/splits): top non-netted per-currency summary strip, Groups / People / Activity tabs,
// single-group detail drilldown, and all Splits dialogs (D226).

import { Button, Card, CheckboxBox } from "@primecoderin/fast-ui-react"
import { CardContent, CardHeader } from "@/shared/components/card-parts"
import { SkeletonBar } from "@/shared/components/skeleton-bar"
import { HandCoins, Plus, QrCode, ReceiptText, UserRound, Users } from "lucide-react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useTranslations } from "next-intl"
import { useState } from "react"

import { useSignedInUser } from "@/features/auth"
import { PageHeader } from "@/shared/components/page-header"
import { RefreshNotice } from "@/shared/components/refresh-notice"
import { SectionError } from "@/shared/components/section-error"
import { useMessageOf } from "@/shared/lib/use-message-of"

import type { GroupMember, SplitContact, SplitExpense } from "../api"
import { useSplitExpenses, useSplitSettlements, useSplitsOverview } from "../queries"
import { groupIdFromSearchParams, parseSplitAddAction, queryWithoutAddParam } from "../split-url-params"
import { ActivityList } from "./activity/activity-list"
import { PeopleList } from "./contacts/people-list"
import { ContactDialog } from "./dialogs/contact-dialog"
import { GroupDialog } from "./dialogs/group-dialog"
import { LogMyShareDialog } from "./dialogs/log-my-share-dialog"
import { PaymentQrDialog, type PaymentReminderTarget } from "./dialogs/payment-qr-dialog"
import { type SettlePreset, SettleUpDialog } from "./dialogs/settle-up-dialog"
import { SplitDialog } from "./dialogs/split-dialog"
import { MyUpiDialog } from "./dialogs/my-upi-dialog"
import { GroupDetailView } from "./groups/group-detail"
import { GroupsList } from "./groups/groups-list"
import { BalanceStrip } from "./summary/balance-strip"

type SplitsTab = "groups" | "people" | "activity"

interface SplitDialogState {
  key: number
  groupId: number | null
  groupName?: string | null
  groupMembers?: readonly GroupMember[]
  defaultCurrency?: string
  editing: SplitExpense | null
}

/** Signed-in Splits workspace page supporting Personal & Shared groups, People obligations, and Activity. */
export function SplitsPage() {
  const t = useTranslations("splits")
  const messageOf = useMessageOf()
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const signedIn = useSignedInUser()
  const [tab, setTab] = useState<SplitsTab>("groups")
  const [includeArchived, setIncludeArchived] = useState(false)
  const [selectedGroupId, setSelectedGroupId] = useState<number | null>(() => groupIdFromSearchParams(searchParams))

  const addAction = parseSplitAddAction(searchParams)
  const [myUpiOpen, setMyUpiOpen] = useState(false)
  const [newGroupOpen, setNewGroupOpen] = useState(() => addAction === "group")
  const [contactDialog, setContactDialog] = useState<{ open: boolean; editing: SplitContact | null }>({
    open: false,
    editing: null,
  })
  const [dialogSeq, setDialogSeq] = useState(1)
  const [splitDialog, setSplitDialog] = useState<SplitDialogState | null>(() =>
    addAction === "split"
      ? { key: 0, groupId: groupIdFromSearchParams(searchParams), defaultCurrency: undefined, editing: null }
      : null,
  )
  const [settleDialog, setSettleDialog] = useState<{ key: number; preset: SettlePreset | null } | null>(() =>
    addAction === "settle" ? { key: 0, preset: null } : null,
  )
  const [lastAddAction, setLastAddAction] = useState(addAction)
  if (addAction !== lastAddAction) {
    setLastAddAction(addAction)
    if (addAction === "group") {
      setNewGroupOpen(true)
    } else if (addAction === "split") {
      const nextKey = dialogSeq + 1
      setDialogSeq(nextKey)
      setSplitDialog({ key: nextKey, groupId: selectedGroupId, defaultCurrency: undefined, editing: null })
    } else if (addAction === "settle") {
      const nextKey = dialogSeq + 1
      setDialogSeq(nextKey)
      setSettleDialog({ key: nextKey, preset: null })
    }
  }

  function clearAddParam() {
    if (!searchParams.has("add")) return
    const nextQuery = queryWithoutAddParam(searchParams)
    setLastAddAction(null)
    router.replace(nextQuery ? `${pathname}?${nextQuery}` : pathname, { scroll: false })
  }
  const [reminderDialog, setReminderDialog] = useState<{
    target: PaymentReminderTarget
    settlePreset?: SettlePreset
  } | null>(null)
  const [loggingShare, setLoggingShare] = useState<SplitExpense | null>(null)

  const overview = useSplitsOverview(includeArchived)
  const splitsFeed = useSplitExpenses()
  const settlementsFeed = useSplitSettlements()
  const defaultCurrency = signedIn.data?.default_currency

  function openNewSplit(
    groupId: number | null = null,
    groupName?: string | null,
    groupMembers?: readonly GroupMember[],
    currency?: string,
  ) {
    setSplitDialog({
      key: Date.now(),
      groupId,
      groupName,
      groupMembers,
      defaultCurrency: currency ?? defaultCurrency,
      editing: null,
    })
  }

  function openEditSplit(split: SplitExpense, groupMembers?: readonly GroupMember[]) {
    setSplitDialog({
      key: Date.now(),
      groupId: split.group_id,
      groupName: split.group_name,
      groupMembers,
      defaultCurrency: split.currency,
      editing: split,
    })
  }

  function openSettle(preset: SettlePreset | null = null) {
    setSettleDialog({ key: Date.now(), preset })
  }

  const tabs: { id: SplitsTab; icon: typeof Users }[] = [
    { id: "groups", icon: Users },
    { id: "people", icon: UserRound },
    { id: "activity", icon: ReceiptText },
  ]

  return (
    <div className="flex flex-col gap-3.5 md:gap-6">
      <PageHeader
        title={t("page.title")}
        description={t("page.description")}
        actions={
          <div className="grid w-full grid-cols-3 gap-2 md:flex md:w-auto md:flex-wrap md:items-center">
            <Button variant="secondary" size="small" onClick={() => setMyUpiOpen(true)} className="max-md:w-full">
              <QrCode className="size-4" />
              <span className="truncate">{t("page.myUpi")}</span>
            </Button>
            <Button variant="secondary" size="small" onClick={() => openSettle(null)} className="max-md:w-full">
              <HandCoins className="size-4" />
              <span className="truncate">{t("page.settleUp")}</span>
            </Button>
            <Button variant="primary" size="small" onClick={() => openNewSplit(null)} className="max-md:w-full">
              <Plus className="size-4" />
              <span className="truncate">{t("page.addSplit")}</span>
            </Button>
          </div>
        }
      />

      {overview.data ? (
        <>
          {overview.isError && (
            <RefreshNotice
              message={messageOf(overview.error)}
              onRetry={() => void overview.refetch()}
              retrying={overview.isFetching}
            />
          )}

          <BalanceStrip totals={overview.data.totals} />

          <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
            <div className="flex flex-wrap gap-1" role="tablist" aria-label={t("page.tabsLabel")}>
              {tabs.map(({ id, icon: Icon }) => (
                <Button
                  key={id}
                  role="tab"
                  id={`splits-tab-${id}`}
                  aria-selected={tab === id}
                  aria-controls={`splits-panel-${id}`}
                  variant={tab === id ? "secondary" : "subtle"}
                  size="small"
                  onClick={() => {
                    setTab(id)
                    if (id !== "groups") setSelectedGroupId(null)
                  }}
                >
                  <Icon className="size-4" />
                  {t(`tabs.${id}`)}
                </Button>
              ))}
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
              <CheckboxBox checked={includeArchived} onCheckedChange={setIncludeArchived} />
              <span>{t("page.showArchived")}</span>
            </label>
          </div>

          <div role="tabpanel" id={`splits-panel-${tab}`} aria-labelledby={`splits-tab-${tab}`}>
            {tab === "groups" &&
              (selectedGroupId !== null ? (
                <GroupDetailView
                  groupId={selectedGroupId}
                  contacts={overview.data.contacts}
                  onBack={() => setSelectedGroupId(null)}
                  onAddSplit={(gid, gname, members, cur) => openNewSplit(gid, gname, members, cur)}
                  onEditSplit={(sp, members) => openEditSplit(sp, members)}
                  onLogMyShare={setLoggingShare}
                  onSettlePreset={(preset) => openSettle(preset)}
                  onRemindTarget={(target, preset) => setReminderDialog({ target, settlePreset: preset })}
                />
              ) : (
                <GroupsList
                  groups={overview.data.groups}
                  onSelectGroup={setSelectedGroupId}
                  onNewGroup={() => setNewGroupOpen(true)}
                />
              ))}

            {tab === "people" && (
              <PeopleList
                people={overview.data.people}
                contacts={overview.data.contacts}
                myUpiId={overview.data.profile.upi_id}
                onAddContact={() => setContactDialog({ open: true, editing: null })}
                onEditContact={(c) => setContactDialog({ open: true, editing: c })}
                onOpenGroup={(gid) => {
                  setTab("groups")
                  setSelectedGroupId(gid)
                }}
                onSettleDirect={(preset) => openSettle(preset)}
                onRemindDirect={(target, settlePreset) => setReminderDialog({ target, settlePreset })}
              />
            )}

            {tab === "activity" && (
              <ActivityList
                splits={splitsFeed.data?.items ?? []}
                settlements={settlementsFeed.data?.items ?? []}
                onEditSplit={(sp) => openEditSplit(sp)}
                onLogMyShare={setLoggingShare}
              />
            )}
          </div>

          <MyUpiDialog
            key={`upi-${myUpiOpen ? "open" : "closed"}-${overview.data.profile.upi_id ?? ""}`}
            open={myUpiOpen}
            profile={overview.data.profile}
            onOpenChange={setMyUpiOpen}
          />
          <GroupDialog
            open={newGroupOpen}
            contacts={overview.data.contacts}
            editing={null}
            onOpenChange={(open) => {
              setNewGroupOpen(open)
              if (!open) clearAddParam()
            }}
            onCreated={(gid) => {
              clearAddParam()
              setTab("groups")
              setSelectedGroupId(gid)
            }}
          />
          <ContactDialog
            key={`contact-${contactDialog.open}-${contactDialog.editing?.id ?? "new"}`}
            open={contactDialog.open}
            editing={contactDialog.editing}
            onOpenChange={(open) => setContactDialog((prev) => ({ ...prev, open }))}
          />
          {splitDialog && (
            <SplitDialog
              key={splitDialog.key}
              open={true}
              contacts={overview.data.contacts}
              groupId={splitDialog.groupId}
              groupName={splitDialog.groupName}
              groupMembers={splitDialog.groupMembers}
              defaultCurrency={splitDialog.defaultCurrency ?? defaultCurrency}
              editing={splitDialog.editing}
              onOpenChange={(open) => {
                if (!open) {
                  setSplitDialog(null)
                  clearAddParam()
                }
              }}
            />
          )}
          {settleDialog && (
            <SettleUpDialog
              key={settleDialog.key}
              open={true}
              contacts={overview.data.contacts}
              defaultCurrency={defaultCurrency}
              preset={settleDialog.preset}
              onOpenChange={(open) => {
                if (!open) {
                  setSettleDialog(null)
                  clearAddParam()
                }
              }}
            />
          )}
          <PaymentQrDialog
            target={reminderDialog?.target ?? null}
            onClose={() => setReminderDialog(null)}
            onRecordSettlement={
              reminderDialog?.settlePreset ? () => openSettle(reminderDialog.settlePreset ?? null) : undefined
            }
          />
          <LogMyShareDialog split={loggingShare} onClose={() => setLoggingShare(null)} />
        </>
      ) : overview.isError ? (
        <SectionError
          title={t("page.loadFailed")}
          message={messageOf(overview.error)}
          onRetry={() => void overview.refetch()}
          retrying={overview.isFetching}
        />
      ) : (
        <div className="grid gap-3.5 md:gap-6" aria-busy="true">
          <Card>
            <CardContent className="grid gap-4 p-5 sm:grid-cols-3">
              {[0, 1, 2].map((index) => (
                <div key={index} className="grid gap-1.5">
                  <SkeletonBar className="h-3.5 w-24" />
                  <SkeletonBar className="h-7 w-28 max-w-full" />
                </div>
              ))}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-3">
              <div className="flex gap-2">
                <SkeletonBar className="h-8 w-24" />
                <SkeletonBar className="h-8 w-24" />
              </div>
              <SkeletonBar className="h-8 w-28" />
            </CardHeader>
            <CardContent className="divide-y divide-border/70">
              {[0, 1, 2, 3].map((index) => (
                <div key={index} className="flex items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <SkeletonBar className="size-9 shrink-0" />
                    <div className="grid min-w-0 flex-1 gap-1.5">
                      <SkeletonBar className="h-4 w-36 max-w-full" />
                      <SkeletonBar className="h-3 w-24 max-w-full" />
                    </div>
                  </div>
                  <SkeletonBar className="h-4 w-20 shrink-0" />
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
