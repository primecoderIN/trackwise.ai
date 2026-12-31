// A component of the assistant feature: conversation viewport built on fast-ui-react's MessageScroller,
// PromptSuggestions (starter cards + follow-up pills), and useElementSize for responsive full-height scrolling.

import {
  MessageScroller,
  PromptSuggestions,
  type MessageScrollerHandle,
  type PromptSuggestion,
} from "@primecoderin/fast-ui-react"
import { useElementSize } from "@primecoderin/fast-ui-react/hooks"
import { BarChart3, Loader2, PlusCircle, Sparkles, Utensils } from "lucide-react"
import { useTranslations } from "next-intl"
import { useEffect, useMemo, useRef } from "react"

import { useSignedInUser } from "@/features/auth"
import { DEFAULT_CURRENCY } from "@/shared/api/contracts.gen"
import { useFormatters } from "@/shared/lib/use-formatters"

import type { A2uiRenderContext } from "../a2ui/protocol"
import type en from "../i18n/en"
import { MESSAGE_ROLES, TOOL_STATUSES, type ChatMessage } from "../model/chat-types"
import { ChatMessageBubble } from "./chat-message"

const MIN_VIEWPORT_HEIGHT = 240
const DEFAULT_VIEWPORT_HEIGHT = 420

const SUGGESTIONS: readonly { key: keyof typeof en.suggestions; icon: typeof Utensils }[] = [
  { key: "foodThisMonth", icon: Utensils },
  { key: "addLunch", icon: PlusCircle },
  { key: "biggestExpenses", icon: BarChart3 },
]

interface ChatTranscriptProps {
  messages: ChatMessage[]
  /** A run is in progress: suggestions are disabled, forms locked, and "Thinking…" may show. */
  sending: boolean
  /** Called with a suggestion's text when it's clicked. */
  onSuggestion: (text: string) => void
  onFormChange: A2uiRenderContext["onChange"]
  onFormSubmit: A2uiRenderContext["onAction"]
}

function isWaiting(last: ChatMessage | undefined): boolean {
  if (last?.role !== MESSAGE_ROLES.assistant) return true
  return !last.text && !last.tools?.some((tool) => tool.status === TOOL_STATUSES.running)
}

function useSuggestionItems(sending: boolean): PromptSuggestion[] {
  const t = useTranslations("assistant")
  const { formatMoney } = useFormatters()
  const userCurrency = useSignedInUser().data?.default_currency ?? DEFAULT_CURRENCY
  const exampleAmount = formatMoney("25", userCurrency)

  return useMemo<PromptSuggestion[]>(
    () =>
      SUGGESTIONS.map(({ key, icon: Icon }) => {
        const label =
          key === "addLunch" ? t("suggestions.addLunch", { amount: exampleAmount }) : t(`suggestions.${key}`)
        return { id: key, label, icon: <Icon className="size-3.5" aria-hidden="true" />, disabled: sending }
      }),
    [t, exampleAmount, sending],
  )
}

/**
 * Conversation viewport built on `MessageScroller`: shows `PromptSuggestions` cards when empty, live streaming
 * `MessageBubble` turns with a jump-to-latest control, and quick follow-up pills once a reply completes.
 */
export function ChatTranscript({ messages, sending, onSuggestion, onFormChange, onFormSubmit }: ChatTranscriptProps) {
  const { ref: viewportRef, height: measuredHeight } = useElementSize()
  const scrollerRef = useRef<MessageScrollerHandle>(null)
  const t = useTranslations("assistant")
  const suggestionItems = useSuggestionItems(sending)
  const last = messages.at(-1)
  const scrollerHeight = Math.max(MIN_VIEWPORT_HEIGHT, Math.floor(measuredHeight || DEFAULT_VIEWPORT_HEIGHT))

  useEffect(() => {
    if (messages.length > 0) scrollerRef.current?.scrollToBottom()
  }, [messages.length, last?.surfaces?.length, sending])

  return (
    <div ref={viewportRef} className="min-h-0 flex-1 overflow-hidden">
      <MessageScroller
        key={messages.length === 0 ? "empty" : "active"}
        scrollerRef={scrollerRef}
        height={scrollerHeight}
        jumpToLatestLabel={t("transcript.jumpToLatest")}
        aria-label={t("transcript.label")}
        className="h-full rounded-none border-0 bg-transparent"
      >
        {messages.length === 0 && (
          <div className="flex flex-1 flex-col justify-center gap-5 py-6">
            <div className="flex flex-col items-center gap-2 text-center">
              <span className="flex size-11 items-center justify-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/20">
                <Sparkles className="size-5" aria-hidden="true" />
              </span>
              <h2 className="text-base font-semibold tracking-tight text-foreground">{t("transcript.emptyTitle")}</h2>
              <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">{t("transcript.hint")}</p>
            </div>
            <PromptSuggestions
              variant="cards"
              items={suggestionItems}
              onSelect={(_item, prompt) => onSuggestion(prompt)}
              aria-label={t("transcript.suggestionsLabel")}
              className="grid-cols-1"
            />
          </div>
        )}

        {messages.map((message, index) => (
          <ChatMessageBubble
            key={message.id}
            message={message}
            streaming={sending && index === messages.length - 1 && message.role === MESSAGE_ROLES.assistant}
            formsLocked={sending}
            onFormChange={onFormChange}
            onFormSubmit={onFormSubmit}
          />
        ))}

        {sending && isWaiting(last) && (
          <div className="inline-flex w-fit items-center gap-2 rounded-full border bg-muted/50 px-3 py-1.5 text-xs text-muted-foreground">
            <Loader2 className="size-3.5 animate-spin text-primary" /> {t("transcript.thinking")}
          </div>
        )}

        {!sending && last?.role === MESSAGE_ROLES.assistant && !last.status && (
          <PromptSuggestions
            variant="pills"
            items={suggestionItems.slice(0, 2)}
            onSelect={(_item, prompt) => onSuggestion(prompt)}
            aria-label={t("transcript.followUpsLabel")}
            className="pt-1"
          />
        )}
      </MessageScroller>
    </div>
  )
}
