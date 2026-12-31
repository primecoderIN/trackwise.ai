"use client"

// App-wide UI-only Privacy Mode provider ("hide balances"): stores only a boolean UI preference in localStorage
// (zero user financial data, preserving D192) and syncs across browser tabs via fast-ui-react's useLocalStorage.

import { useLocalStorage } from "@primecoderin/fast-ui-react/hooks"
import { useCallback, useMemo, type ReactNode } from "react"

import { PrivacyModeContext } from "./privacy-context"

const PRIVACY_STORAGE_KEY = "trackwise-privacy-mode"

/** Provides global Privacy Mode state for masking financial totals via `SensitiveAmount`. */
export function PrivacyModeProvider({ children }: { children: ReactNode }) {
  const [hidden, setHidden] = useLocalStorage<boolean>(PRIVACY_STORAGE_KEY, false)
  const toggle = useCallback(() => setHidden((current) => !current), [setHidden])
  const value = useMemo(() => ({ hidden, setHidden, toggle }), [hidden, setHidden, toggle])
  return <PrivacyModeContext value={value}>{children}</PrivacyModeContext>
}
