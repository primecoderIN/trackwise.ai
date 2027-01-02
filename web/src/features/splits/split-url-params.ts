// Pure helpers for parsing and clearing one-shot `?add=` and `?group=` URL query parameters on the Splits page.
// Part of the splits feature; used by splits-page.tsx for mobile Quick-Add deep-links (`D232`).

/** One-shot creation actions supported via `/splits?add=<action>`. */
export type SplitAddAction = "split" | "settle" | "group"

const VALID_ADD_ACTIONS: ReadonlySet<string> = new Set<SplitAddAction>(["split", "settle", "group"])

/** Reads a validated `SplitAddAction` from URL search params, or `null` when absent/unknown. */
export function parseSplitAddAction(params: URLSearchParams): SplitAddAction | null {
  const raw = params.get("add")
  return raw && VALID_ADD_ACTIONS.has(raw) ? (raw as SplitAddAction) : null
}

/** Reads a positive integer group ID from `?group=<id>`, or `null` when absent/invalid. */
export function groupIdFromSearchParams(params: URLSearchParams): number | null {
  const raw = params.get("group")
  const parsed = raw ? Number(raw) : Number.NaN
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null
}

/** Returns the query string without the one-shot `add` parameter, preserving any other active params (e.g. `group`). */
export function queryWithoutAddParam(params: URLSearchParams): string {
  const next = new URLSearchParams(params.toString())
  next.delete("add")
  return next.toString()
}
