// A component of the assistant feature: renders a turn's tool calls and A2A delegations as a collapsible
// fast-ui-react `Trace` timeline with live running status and localized screen-reader status labels.

import { Trace, type TraceStatusLabels, type TraceStep, type TraceStepStatus } from "@primecoderin/fast-ui-react"
import { useTranslations } from "next-intl"
import { useMemo } from "react"

import { TOOL_STATUSES, type ToolActivity } from "../model/chat-types"

function stepStatusOf(status: ToolActivity["status"]): TraceStepStatus {
  if (status === TOOL_STATUSES.running) return "running"
  if (status === TOOL_STATUSES.done) return "success"
  return "error"
}

/** Collapsible tool-execution timeline rendered inside assistant message bubbles. */
export function ToolTrace({ tools }: { tools: readonly ToolActivity[] }) {
  const t = useTranslations("assistant")
  const anyRunning = tools.some((tool) => tool.status === TOOL_STATUSES.running)

  const statusLabels = useMemo<TraceStatusLabels>(
    () => ({
      pending: t("trace.status.pending"),
      running: t("trace.status.running"),
      success: t("trace.status.success"),
      error: t("trace.status.error"),
    }),
    [t],
  )

  const steps = useMemo<TraceStep[]>(
    () =>
      tools.map((tool) => {
        const isUnknown = tool.status === TOOL_STATUSES.unknown
        const title =
          tool.status === TOOL_STATUSES.running
            ? tool.labels.running
            : tool.status === TOOL_STATUSES.failed
              ? tool.labels.failed
              : isUnknown
                ? `${tool.labels.done}?`
                : tool.labels.done
        return {
          id: tool.id,
          title,
          status: stepStatusOf(tool.status),
          detail: isUnknown ? t("chips.notConfirmed") : tool.detail,
        }
      }),
    [tools, t],
  )

  const heading = anyRunning
    ? t("trace.runningTitle", { count: tools.length })
    : t("trace.title", { count: tools.length })

  return (
    <Trace title={heading} steps={steps} defaultExpanded={anyRunning} statusLabels={statusLabels} className="w-full" />
  )
}
