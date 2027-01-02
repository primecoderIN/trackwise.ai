// The conversation, as a custom hook: holds messages, dispatches scoped cache refreshes and browser UI effects,
// and wires runAgent events to pure transcript transformations.

import { EventType } from "@ag-ui/core"
import { useTranslations } from "next-intl"
import { useCallback, useMemo, useRef, useState } from "react"

import { AGUI } from "@/shared/api/contracts.gen"
import { ApiError } from "@/shared/api/http"
import type { DataScope } from "@/shared/config/data-scopes"
import { reportUnexpected } from "@/shared/lib/errors"
import { useMessageOf } from "@/shared/lib/use-message-of"

import type { A2uiAction } from "../a2ui/protocol"
import { changedScopesOf, uiEffectOf, type UiEffectListener } from "../api/agent-events"
import { runAgent, type AgentPrompt, type RunAgent } from "../api/agent-stream"
import { MESSAGE_ROLES, type ChatMessage, type ChatState } from "./chat-types"
import { mayHaveChanged, NEW_RUN, trackEvent } from "./run-progress"
import * as transcript from "./transcript"
import { useAgentRun } from "./use-agent-run"

const CLIENT_ERROR_MIN = 400
const CLIENT_ERROR_MAX = 500
const REQUEST_TIMEOUT_STATUS = 408
const TOO_MANY_REQUESTS_STATUS = 429

function isPreExecutionClientError(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    error.status >= CLIENT_ERROR_MIN &&
    error.status < CLIENT_ERROR_MAX &&
    error.status !== REQUEST_TIMEOUT_STATUS &&
    error.status !== TOO_MANY_REQUESTS_STATUS
  )
}

/** Everything about the active assistant conversation, including UI effect subscriptions and live UI state. */
export function useChat(
  onDataChanged: (scopes?: readonly DataScope[]) => void,
  runAgentFn: RunAgent = runAgent,
): ChatState {
  const t = useTranslations("assistant")
  const messageOf = useMessageOf()
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const nextId = useRef(0)
  const submitting = useRef<Set<string>>(new Set())
  const uiListeners = useRef<Set<UiEffectListener>>(new Set())
  const { sending, run: runAgentOnce, stop, forgetThread, setUiStateReader } = useAgentRun(runAgentFn)

  const reset = useCallback(() => {
    stop()
    submitting.current.clear()
    setMessages([])
    forgetThread()
  }, [forgetThread, stop])

  const subscribeUiEffects = useCallback((listener: UiEffectListener) => {
    uiListeners.current.add(listener)
    return () => {
      uiListeners.current.delete(listener)
    }
  }, [])

  const run = useCallback(
    async (shown: string, prompt: AgentPrompt) => {
      const userId = nextId.current++
      const replyId = nextId.current++
      const attachment = "file" in prompt ? prompt.file?.name : undefined
      setMessages((current) =>
        transcript.appendMessage(current, { id: userId, role: MESSAGE_ROLES.user, text: shown, attachment }),
      )
      let progress = NEW_RUN
      let failedWith: unknown
      let resetAfterTurn = false
      const ok = await runAgentOnce(prompt, {
        onEvent: (event) => {
          progress = trackEvent(progress, event)
          if (event.type === EventType.STATE_SNAPSHOT) {
            onDataChanged(changedScopesOf(event.snapshot))
          }
          const effect = uiEffectOf(event)
          if (effect) {
            if (effect.kind === AGUI.uiEffects.kinds.startNewChat) {
              resetAfterTurn = true
            } else {
              for (const listener of uiListeners.current) listener(effect)
            }
          }
          setMessages((current) => transcript.applyAgentEvent(current, replyId, event))
        },
        onFailed: (error) => {
          failedWith = error
          reportUnexpected(error)
          const unfinished = progress.running
          if (unfinished.size > 0) {
            setMessages((current) => transcript.markToolsUnknown(current, replyId, unfinished))
            onDataChanged()
          }
          const endId = nextId.current++
          setMessages((current) =>
            transcript.appendMessage(
              current,
              transcript.endedEarlyMessage(endId, error, {
                stopped: t("transcript.stopped"),
                connectionLost: t("stream.connectionLost"),
                messageOf,
                streamError: (key) => t(`stream.${key}`),
              }),
            ),
          )
        },
      })
      if (ok && resetAfterTurn) reset()
      return { ok, mayHaveChanged: mayHaveChanged(progress), error: failedWith }
    },
    [messageOf, onDataChanged, reset, runAgentOnce, t],
  )

  const send = useCallback(
    async (text: string, file?: File) => {
      await run(text, { text, file })
    },
    [run],
  )

  const setFormValue = useCallback((surfaceId: string, path: string, value: unknown) => {
    setMessages((current) => transcript.setFormValue(current, surfaceId, path, value))
  }, [])

  const submitForm = useCallback(
    async (action: A2uiAction) => {
      if (submitting.current.has(action.surfaceId)) return
      submitting.current.add(action.surfaceId)
      setMessages((current) => transcript.setSubmitted(current, action.surfaceId, true))
      const outcome = await run(
        transcript.sentText(action, (values) => t("transcript.sent", { values })),
        { action },
      )
      if (!outcome.ok) {
        if (!outcome.mayHaveChanged && isPreExecutionClientError(outcome.error)) {
          submitting.current.delete(action.surfaceId)
          setMessages((current) => transcript.setSubmitted(current, action.surfaceId, false))
        } else if (!outcome.mayHaveChanged) {
          onDataChanged()
        }
      }
    },
    [onDataChanged, run, t],
  )

  return useMemo(
    () => ({ messages, sending, send, stop, setFormValue, submitForm, reset, subscribeUiEffects, setUiStateReader }),
    [messages, sending, send, stop, setFormValue, submitForm, reset, subscribeUiEffects, setUiStateReader],
  )
}
