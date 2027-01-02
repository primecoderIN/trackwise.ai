// Holds the assistant conversation above the pages, so it survives closing the panel and changing page.

import { useCallback, useEffect, useRef, type ReactNode } from "react"

import type { DataScope } from "@/shared/config/data-scopes"

import { AssistantContext } from "./assistant-context"
import { useChat } from "./use-chat"

interface AssistantProviderProps {
  /** Called when the assistant mutates server state; `scopes` names the affected `DATA_SCOPES` (or all when omitted). */
  onDataChanged: (scopes?: readonly DataScope[]) => void
  children: ReactNode
}

/** Runs the conversation (`useChat`) and shares it with this feature's components and shell UI bridge. */
export function AssistantProvider({ onDataChanged, children }: AssistantProviderProps) {
  const latest = useRef(onDataChanged)
  useEffect(() => {
    latest.current = onDataChanged
  }, [onDataChanged])

  const dataChanged = useCallback((scopes?: readonly DataScope[]) => latest.current(scopes), [])
  const chat = useChat(dataChanged)
  return <AssistantContext value={chat}>{children}</AssistantContext>
}
