import { createContext, useContext } from 'react'

/* ============================================================================
   Interface preferences.

   Officer-facing display settings, held for the tab session. Deliberately
   small - a settings screen full of switches nobody touches is exactly the
   admin-panel feel this product avoids.
   ========================================================================= */

export type MotionPreference = 'system' | 'reduced'

export interface Preferences {
  /** Desktop sidebar rail state. */
  sidebarCollapsed: boolean
  /** Seconds on the header clock. Off by default; it draws the eye. */
  showSeconds: boolean
  /**
   * `system` follows the OS setting. `reduced` forces motion off regardless,
   * for officers on shared machines who cannot change the OS preference.
   */
  motion: MotionPreference
}

export const DEFAULT_PREFERENCES: Preferences = {
  sidebarCollapsed: false,
  showSeconds: false,
  motion: 'system',
}

export interface PreferencesContextValue {
  preferences: Preferences
  setPreference: <K extends keyof Preferences>(key: K, value: Preferences[K]) => void
  reset: () => void
}

export const PreferencesContext = createContext<PreferencesContextValue | null>(null)

export function usePreferences(): PreferencesContextValue {
  const value = useContext(PreferencesContext)
  if (!value) {
    throw new Error('usePreferences must be used inside <PreferencesProvider>.')
  }
  return value
}
