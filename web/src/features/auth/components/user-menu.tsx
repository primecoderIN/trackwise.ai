// The sidebar footer's account menu: who is signed in, a shortcut to Settings, and Sign out. Part of the auth feature
// (components/); provider-agnostic. Signing out notifies other tabs, clears cached server data, and delegates session
// termination to the active auth provider adapter (D192).

import { Button, Menu, MenuItem, MenuLinkItem, MenuSeparator } from "@primecoderin/fast-ui-react"
import { useQueryClient } from "@tanstack/react-query"
import { ChevronsUpDown, LogOut, Settings } from "lucide-react"
import Link from "next/link"
import { useTranslations } from "next-intl"

import { localizedPath, ROUTES } from "@/shared/config/routes"
import { useLanguage } from "@/shared/i18n"
import { cn } from "@/shared/lib/utils"

import { useAuthRuntime } from "../provider-contract"
import { useSignedInUser } from "../queries"
import { broadcastSessionChange } from "../use-session-sync"
import { UserAvatar } from "./user-avatar"

/** The person's picture and name; opened, their email, Settings link, and Sign out. Nothing while signed out. */
export function UserMenu({ compact = false }: { compact?: boolean }) {
  const t = useTranslations("auth")
  const { language } = useLanguage()
  const queryClient = useQueryClient()
  const auth = useAuthRuntime()
  const user = useSignedInUser().data
  if (!user) return null
  const name = user.name ?? user.email ?? t("userMenu.you")

  function handleSignOut(): void {
    broadcastSessionChange()
    queryClient.clear()
    void auth.signOut(localizedPath(ROUTES.signIn, language))
  }

  return (
    <Menu
      align="start"
      trigger={
        <Button
          variant="subtle"
          size="small"
          aria-label={t("userMenu.label", { name })}
          className={cn("h-9 min-w-0 justify-start gap-2 px-1.5", compact ? "size-9 justify-center px-0" : "flex-1")}
        >
          <UserAvatar name={name} picture={user.avatar_url} />
          {!compact && (
            <>
              <span className="min-w-0 flex-1 truncate text-start text-xs font-medium">{name}</span>
              <ChevronsUpDown className="size-3.5 shrink-0 text-fg-secondary" aria-hidden="true" />
            </>
          )}
        </Button>
      }
    >
      <div className="min-w-48 px-3 py-2">
        <p className="text-xs text-fg-secondary">{t("userMenu.signedInAs")}</p>
        <p className="truncate text-sm font-medium text-fg">{name}</p>
        {user.email && user.email !== name && <p className="truncate text-xs text-fg-secondary">{user.email}</p>}
      </div>
      <MenuSeparator />
      <MenuLinkItem icon={<Settings />} render={<Link href={ROUTES.settings} />}>
        {t("userMenu.settings")}
      </MenuLinkItem>
      <MenuItem icon={<LogOut />} tone="danger" onClick={handleSignOut}>
        {t("userMenu.signOut")}
      </MenuItem>
    </Menu>
  )
}
