// Privacy Mode React context and hook (separate from PrivacyModeProvider for React Fast Refresh). Part of shared/.

import { createContext, useContext } from "react"

export interface PrivacyModeValue {
  /** Whether sensitive balances and financial totals are currently blurred. */
  hidden: boolean
  setHidden: (next: boolean) => void
  toggle: () => void
}

export const PrivacyModeContext = createContext<PrivacyModeValue>({
  hidden: false,
  setHidden: () => undefined,
  toggle: () => undefined,
})

/** Read and toggle global Privacy Mode ("hide balances"). */
export function usePrivacyMode(): PrivacyModeValue {
  return useContext(PrivacyModeContext)
}
