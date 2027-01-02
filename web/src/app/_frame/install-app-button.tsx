"use client"

// Unobtrusive sidebar control to install trackwise.ai as a PWA: invokes Chromium's native install prompt when
// available or opens a concise iOS "Share -> Add to Home Screen" guide dialog, and stays hidden once installed (D230).
// Part of app/_frame/.

import { Button, Dialog } from "@primecoderin/fast-ui-react"
import { Download, Smartphone } from "lucide-react"
import { useTranslations } from "next-intl"
import { useState } from "react"

import { useInstallApp } from "@/app/_shell/install-prompt"
import { APP_NAME } from "@/shared/config/app"
import { cn } from "@/shared/lib/utils"

interface InstallAppButtonProps {
  /** Whether to render as a compact icon button (collapsed sidebar rail or public top header). */
  collapsed?: boolean
  /** Render as a prominent mobile card banner (inside the mobile More drawer) instead of a compact sidebar button. */
  banner?: boolean
  /** Optional class override (e.g. removing sidebar bottom margin inside headers or drawers). */
  className?: string
  /** Optional callback run after a native install completes (e.g. closing the mobile drawer). */
  onInstalled?: () => void
}

/** PWA install trigger + iOS Home Screen instructions dialog; renders nothing when already installed. */
export function InstallAppButton({ collapsed = false, banner = false, className, onInstalled }: InstallAppButtonProps) {
  const t = useTranslations("app")
  const tCommon = useTranslations("common")
  const { mode, triggerInstall } = useInstallApp()
  const [iosGuideOpen, setIosGuideOpen] = useState(false)

  if (mode === "hidden") return null

  function handleClick() {
    if (mode === "ios") {
      setIosGuideOpen(true)
      return
    }
    void triggerInstall().then((accepted) => {
      if (accepted) onInstalled?.()
    })
  }

  return (
    <>
      {banner ? (
        <div
          className={cn(
            "flex items-center justify-between gap-3 rounded-2xl border border-primary/40 bg-primary-light/70 p-3.5",
            className,
          )}
        >
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-fg">{t("install.bannerTitle", { app: APP_NAME })}</p>
            <p className="mt-0.5 text-xs text-fg-secondary">{t("install.bannerDescription")}</p>
          </div>
          <Button
            variant="primary"
            size="small"
            icon={<Download />}
            aria-label={t("install.ariaLabel", { app: APP_NAME })}
            onClick={handleClick}
            className="shrink-0"
          >
            {t("install.button")}
          </Button>
        </div>
      ) : collapsed ? (
        <Button
          variant="icon"
          size="small"
          icon={<Download />}
          aria-label={t("install.ariaLabel", { app: APP_NAME })}
          title={t("install.button")}
          onClick={handleClick}
          className={cn("mb-1.5", className)}
        />
      ) : (
        <Button
          variant="secondary"
          size="small"
          icon={<Download />}
          aria-label={t("install.ariaLabel", { app: APP_NAME })}
          onClick={handleClick}
          className={cn("mb-2 w-full justify-start", className)}
        >
          {t("install.button")}
        </Button>
      )}

      {mode === "ios" && (
        <Dialog
          open={iosGuideOpen}
          onOpenChange={setIosGuideOpen}
          size="narrow"
          icon={<Smartphone className="size-4" aria-hidden="true" />}
          title={t("install.title", { app: APP_NAME })}
          description={t("install.description", { app: APP_NAME })}
          closeLabel={tCommon("ui.close")}
          actions={
            <Button variant="primary" onClick={() => setIosGuideOpen(false)}>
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
      )}
    </>
  )
}
