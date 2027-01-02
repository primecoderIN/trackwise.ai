// The run lifecycle: one agent run at a time on this conversation's thread, with shared dataVersion, live UI state
// forwarding, Stop, and the "sending" flag.

import { EventType } from "@ag-ui/core"
import { useCallback, useEffect, useRef, useState } from "react"

import { newId } from "@/shared/lib/ids"

import { dataVersionOf, type AssistantUiState } from "../api/agent-events"
import type { AgentEvent, AgentPrompt, RunAgent } from "../api/agent-stream"

/** What a run reports to its caller as it goes. */
export interface RunHandlers {
  onEvent: (event: AgentEvent) => void
  onFailed: (error: unknown) => void
}

/** Runs the agent once per call, tracking `threadId`, `dataVersion`, and `AbortController`. */
export function useAgentRun(runAgentFn: RunAgent) {
  const [sending, setSending] = useState(false)
  const threadId = useRef<string | null>(null)
  const dataVersion = useRef(0)
  const controller = useRef<AbortController | null>(null)
  const uiStateReader = useRef<(() => AssistantUiState) | null>(null)

  const setUiStateReader = useCallback((reader: (() => AssistantUiState) | null) => {
    uiStateReader.current = reader
  }, [])

  const run = useCallback(
    async (prompt: AgentPrompt, handlers: RunHandlers): Promise<boolean> => {
      if (controller.current) return false
      const abort = new AbortController()
      controller.current = abort
      setSending(true)
      threadId.current ??= newId()
      const uiState = uiStateReader.current?.()
      const onEvent = (event: AgentEvent) => {
        if (event.type === EventType.STATE_SNAPSHOT) {
          const nextVersion = dataVersionOf(event.snapshot)
          if (nextVersion === undefined || nextVersion <= dataVersion.current) return
          dataVersion.current = nextVersion
        }
        handlers.onEvent(event)
      }
      try {
        await runAgentFn(threadId.current, prompt, dataVersion.current, onEvent, abort.signal, uiState)
        return true
      } catch (error) {
        handlers.onFailed(error)
        return false
      } finally {
        if (controller.current === abort) {
          controller.current = null
          setSending(false)
        }
      }
    },
    [runAgentFn],
  )

  useEffect(() => () => controller.current?.abort(), [])

  const stop = useCallback(() => {
    controller.current?.abort()
  }, [])

  const forgetThread = useCallback(() => {
    threadId.current = null
  }, [])

  return { sending, run, stop, forgetThread, setUiStateReader }
}
