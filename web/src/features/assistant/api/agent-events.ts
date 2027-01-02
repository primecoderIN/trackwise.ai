// Reads the parts of AG-UI events that @ag-ui/core leaves open (`metadata`, `snapshot`, `CUSTOM` payloads): chip
// labels, tool outcome, remote agent task detail, shared dataVersion, changedScopes, and validated UI_EFFECT objects.

import { EventType, type Event as AgentEvent } from "@ag-ui/core"

import { AGUI } from "@/shared/api/contracts.gen"
import { DATA_SCOPES, type DataScope } from "@/shared/config/data-scopes"
import { isObject } from "@/shared/lib/guards"

/** What a tool's chip says while it runs, and after it worked or failed. */
export interface ToolLabels {
  running: string
  done: string
  failed: string
}

/** Validated live browser UI snapshot sent to the server in `RunAgentInput.state.ui`. */
export interface AssistantUiState {
  theme?: "light" | "dark" | "system"
  resolved_theme?: "light" | "dark"
  accent?: string
  privacy_hidden?: boolean
  current_page?: string
  browser_timezone?: string | null
}

/** Listener notified whenever the server emits a `CUSTOM` `"ui_effect"` event. */
export type UiEffectListener = (effect: Record<string, unknown>) => void

const VALID_SCOPES: ReadonlySet<string> = new Set(Object.values(DATA_SCOPES))

function isDataScope(value: unknown): value is DataScope {
  return typeof value === "string" && VALID_SCOPES.has(value)
}

/** The chip labels the backend sends in `TOOL_CALL_START` metadata, falling back to the tool name. */
export function toolLabelsOf(metadata: unknown, name: string): ToolLabels {
  const labels = isObject(metadata) ? metadata[AGUI.metadata.labels] : undefined
  if (
    isObject(labels) &&
    typeof labels.running === "string" &&
    typeof labels.done === "string" &&
    typeof labels.failed === "string"
  ) {
    return { running: labels.running, done: labels.done, failed: labels.failed }
  }
  return { running: name, done: name, failed: name }
}

/** Whether a tool call worked, from `TOOL_CALL_RESULT` metadata. */
export function toolSucceeded(metadata: unknown): boolean {
  return !(isObject(metadata) && metadata[AGUI.metadata.ok] === false)
}

/** Remote agent task suffix from `TOOL_CALL_RESULT` metadata, if present. */
export function toolDetailOf(metadata: unknown): string | undefined {
  const detail = isObject(metadata) ? metadata[AGUI.metadata.detail] : undefined
  return typeof detail === "string" && detail !== "" ? detail : undefined
}

/** The numeric `dataVersion` in a `STATE_SNAPSHOT`, or undefined. */
export function dataVersionOf(snapshot: unknown): number | undefined {
  const version = isObject(snapshot) ? snapshot[AGUI.stateDataVersion] : undefined
  return typeof version === "number" ? version : undefined
}

/** The validated `DataScope[]` list in a `STATE_SNAPSHOT`'s `changedScopes`, or undefined. */
export function changedScopesOf(snapshot: unknown): DataScope[] | undefined {
  const raw = isObject(snapshot) ? snapshot[AGUI.stateChangedScopes] : undefined
  if (!Array.isArray(raw)) return undefined
  const scopes = raw.filter(isDataScope)
  return scopes.length > 0 ? scopes : undefined
}

/** Extract a `CUSTOM` `"ui_effect"` payload object, or undefined for other events. */
export function uiEffectOf(event: AgentEvent): Record<string, unknown> | undefined {
  if (event.type !== EventType.CUSTOM || event.name !== AGUI.customEvents.uiEffect) return undefined
  return isObject(event.value) && typeof event.value.kind === "string" ? event.value : undefined
}
