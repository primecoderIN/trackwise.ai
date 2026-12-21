// Pure progress helpers for the budgets feature: maps backend budget state to semantic fast-ui ProgressTone and
// clamps percent strings into [0, 100] for determinate ProgressBar/ProgressCircle fill and pace tick positioning.

import type { ProgressTone } from "@primecoderin/fast-ui-react"

import { BUDGETS } from "@/shared/api/contracts.gen"
import { pick } from "@/shared/lib/guards"

import type { BudgetState } from "./api"

const STATE_TONES: Readonly<Record<BudgetState, ProgressTone>> = {
  [BUDGETS.states.on_track]: "success",
  [BUDGETS.states.near_limit]: "warning",
  [BUDGETS.states.over_limit]: "error",
}

/** Maps a backend BudgetState to its semantic @primecoderin/fast-ui-react ProgressTone. */
export function budgetProgressTone(state: BudgetState): ProgressTone {
  return pick(STATE_TONES, state) ?? "primary"
}

/** Clamps a numeric percent string ("84.0") into [0, 100] for meter fill and pace tick positioning. */
export function clampedBudgetPercent(value: string): number {
  const number = Number(value)
  return Number.isFinite(number) ? Math.min(Math.max(number, 0), BUDGETS.fullPercent) : 0
}
