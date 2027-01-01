// A component of the assistant feature: one message in the conversation built on fast-ui-react's MessageBubble
// with streaming indicator, copy-reply action (via useClipboard), collapsible tool Trace, and A2UI surfaces.

import { Button, MessageBubble } from "@primecoderin/fast-ui-react"
import { useClipboard } from "@primecoderin/fast-ui-react/hooks"
import { Check, Copy } from "lucide-react"
import { useTranslations } from "next-intl"
import { memo } from "react"

import { toast } from "@/shared/lib/toast"
import { cn } from "@/shared/lib/utils"

import { A2uiSurfaceView } from "../a2ui/a2ui-surface"
import type { A2uiRenderContext } from "../a2ui/protocol"
import { MESSAGE_ROLES, MESSAGE_STATUSES, type ChatMessage, type MessageStatus } from "../model/chat-types"
import { AttachedFile } from "./attached-file"
import { MarkdownText } from "./markdown-text"
import { ToolTrace } from "./tool-chip"

const ENDED_STYLES: Readonly<Record<MessageStatus, string>> = {
  failed: "rounded-xl border border-destructive/35 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive",
  stopped: "rounded-xl border bg-muted/40 px-3.5 py-2 text-sm text-muted-foreground",
}

interface ChatMessageBubbleProps {
  message: ChatMessage
  /** Whether tokens are currently streaming into this message. */
  streaming?: boolean
  /** While a run is in progress, forms can't be changed or sent. */
  formsLocked?: boolean
  onFormChange?: A2uiRenderContext["onChange"]
  onFormSubmit?: A2uiRenderContext["onAction"]
}

/**
 * One message turn rendered with `MessageBubble`: right-aligned user pills with attachment chips, and assistant
 * bubbles with collapsible tool `Trace`, A2UI cards/charts, Markdown prose, streaming cursor, and Copy action.
 */
export const ChatMessageBubble = memo(function ChatMessageBubble({
  message,
  streaming = false,
  formsLocked,
  onFormChange,
  onFormSubmit,
}: ChatMessageBubbleProps) {
  const t = useTranslations("assistant")
  const { copy, copied } = useClipboard({ timeoutMs: 1800 })
  const isUser = message.role === MESSAGE_ROLES.user
  const displayText = message.text || (message.status === MESSAGE_STATUSES.failed ? t("stream.connectionLost") : "")

  async function handleCopy() {
    const ok = await copy(displayText)
    if (!ok) toast.error(t("transcript.copyFailed"))
  }

  if (isUser) {
    return (
      <div className="flex flex-col items-end gap-1.5">
        {message.attachment && <AttachedFile name={message.attachment} />}
        {displayText && (
          <MessageBubble sender="user" showAvatar={false} className="w-full">
            <span className="wrap-break-word whitespace-pre-wrap">{displayText}</span>
          </MessageBubble>
        )}
      </div>
    )
  }

  // The Copy row is always part of an assistant turn (hidden until the reply is complete) so finishing a stream never
  // adds a row; its width is fixed so "Copy reply" ↔ "Copied" never moves its neighbours.
  const copyReady = !streaming && Boolean(displayText) && !message.status
  const copyAction = (
    <Button
      variant="subtle"
      size="small"
      icon={copied ? <Check /> : <Copy />}
      onClick={() => void handleCopy()}
      disabled={!copyReady}
      aria-hidden={!copyReady}
      tabIndex={copyReady ? undefined : -1}
      className={cn("min-w-28 justify-center", !copyReady && "invisible")}
      aria-label={copied ? t("transcript.copiedReply") : t("transcript.copyReply")}
    >
      {copied ? t("transcript.copiedReply") : t("transcript.copyReply")}
    </Button>
  )

  const hasStructuredContent =
    Boolean(message.tools && message.tools.length > 0) || Boolean(message.surfaces && message.surfaces.length > 0)

  // `streaming` is deliberately not passed to MessageBubble: its pulsing cursor sits on a line of its own under the
  // text, so the bubble would shrink by a line the moment the stream ended. Turns with tool traces or A2UI cards take
  // the full track width so expanding a trace or streaming details never snaps the bubble wider or narrower.
  return (
    <MessageBubble
      sender="assistant"
      author={t("transcript.assistantAuthor")}
      avatarText="AI"
      actions={copyAction}
      className={cn("w-full", hasStructuredContent && "[&>div]:w-full [&>div>div]:w-full")}
    >
      <div className="flex w-full flex-col gap-2.5">
        {message.tools && message.tools.length > 0 && <ToolTrace tools={message.tools} />}

        {message.surfaces && message.surfaces.length > 0 && (
          <div className="flex w-full flex-col gap-2.5">
            {message.surfaces.map((surface) => (
              <A2uiSurfaceView
                key={surface.id}
                surface={surface}
                locked={formsLocked}
                onChange={onFormChange}
                onAction={onFormSubmit}
              />
            ))}
          </div>
        )}

        {displayText &&
          (message.status ? (
            <div className={cn("w-full wrap-break-word whitespace-pre-wrap", ENDED_STYLES[message.status])}>
              {displayText}
            </div>
          ) : (
            <div className="w-full text-foreground">
              <MarkdownText text={displayText} />
            </div>
          ))}
      </div>
    </MessageBubble>
  )
})
