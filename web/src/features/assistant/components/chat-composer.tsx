// A component of the assistant feature: composable AI prompt composer built on fast-ui-react's PromptInput with
// IME-safe Enter submit, streaming Stop state, receipt thumbnail header, paste support, and receipt-only send.

import { Button, PromptInput, type PromptInputLabels } from "@primecoderin/fast-ui-react"
import { SendHorizontal } from "lucide-react"
import { useTranslations } from "next-intl"
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react"

import { LIMITS } from "@/shared/api/contracts.gen"
import { toast } from "@/shared/lib/toast"

import { attachmentProblem, MAX_RECEIPT_MB } from "../model/attachments"
import { AttachButton } from "./attach-button"
import { AttachedFile } from "./attached-file"

interface ChatComposerProps {
  /** A run is in progress: typing still works, Send becomes Stop. */
  sending: boolean
  /** Optional externally dropped receipt file (from ChatPanel drag-and-drop). */
  droppedFile?: File | null
  /** Clears `droppedFile` once absorbed into the composer's draft state. */
  onConsumeDroppedFile?: () => void
  /** Called with the trimmed text and optional attached receipt when the user sends. */
  onSend: (text: string, file?: File) => void
  /** Called by Stop. */
  onStop: () => void
}

/**
 * AI composer built on `PromptInput`: auto-grows cleanly, supports Ctrl/⌘+V receipt paste, previews attached
 * receipt photos in the header slot, and switches between Send, Send receipt, and Stop.
 */
export const ChatComposer = memo(function ChatComposer({
  sending,
  droppedFile,
  onConsumeDroppedFile,
  onSend,
  onStop,
}: ChatComposerProps) {
  const [input, setInput] = useState("")
  const [file, setFile] = useState<File | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const t = useTranslations("assistant")

  useEffect(() => {
    if (!droppedFile) return
    setFile(droppedFile)
    onConsumeDroppedFile?.()
  }, [droppedFile, onConsumeDroppedFile])

  const sendFileOnly = useCallback(() => {
    if (sending || !file) return
    onSend("", file)
    setFile(null)
  }, [sending, file, onSend])

  useEffect(() => {
    const el = textareaRef.current
    if (!el) return
    const handlePaste = (event: ClipboardEvent) => {
      if (sending) return
      const pastedFile = Array.from(event.clipboardData?.files ?? [])[0]
      if (!pastedFile) return
      const problem = attachmentProblem(pastedFile)
      if (problem) {
        toast.error(t(`composer.${problem}`, { name: pastedFile.name, max: MAX_RECEIPT_MB }))
        return
      }
      event.preventDefault()
      setFile(pastedFile)
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing || sending || !file || input.trim()) return
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault()
        sendFileOnly()
      }
    }
    el.addEventListener("paste", handlePaste)
    el.addEventListener("keydown", handleKeyDown)
    return () => {
      el.removeEventListener("paste", handlePaste)
      el.removeEventListener("keydown", handleKeyDown)
    }
  }, [sending, file, input, sendFileOnly, t])

  const labels = useMemo<PromptInputLabels>(
    () => ({ inputLabel: t("composer.label"), send: t("composer.send"), stop: t("composer.stop") }),
    [t],
  )

  function handleSubmit(text: string) {
    if (sending) return
    onSend(text, file ?? undefined)
    setInput("")
    setFile(null)
  }

  return (
    <div className="shrink-0 border-t border-border/80 bg-background p-3 max-md:pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <PromptInput
        value={input}
        onValueChange={setInput}
        onSubmit={handleSubmit}
        onStop={onStop}
        streaming={sending}
        placeholder={t("composer.placeholder")}
        maxRows={5}
        maxLength={LIMITS.messageLength}
        labels={labels}
        inputRef={textareaRef}
        header={
          file ? (
            // The Send receipt button lives beside the chip (not in the action bar), so typing or clearing text
            // never makes a second send button appear or vanish.
            <div className="flex items-center justify-between gap-2">
              <AttachedFile name={file.name} file={file} onRemove={() => setFile(null)} />
              <Button
                variant="primary"
                size="small"
                icon={<SendHorizontal />}
                disabled={sending}
                onClick={() => handleSubmit(input.trim())}
                className="shrink-0"
              >
                {t("composer.sendReceipt")}
              </Button>
            </div>
          ) : undefined
        }
        footer={<AttachButton disabled={sending} onAttach={setFile} />}
      />
      <p className="mt-1.5 hidden px-1 text-[11px] text-muted-foreground/80 sm:block">{t("composer.hint")}</p>
    </div>
  )
})
