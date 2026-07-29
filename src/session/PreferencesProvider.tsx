import { useCallback, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { MotionConfig } from 'framer-motion'
import {
  DEFAULT_PREFERENCES,
  PreferencesContext,
} from './preferencesStore'
import type { Preferences } from './preferencesStore'
import { readSession, writeSession } from './storage'
import { easeStandard } from '@/lib/motion'

/* ============================================================================
   PreferencesProvider

   Owns display preferences and, because the motion preference is one of them,
   also owns `MotionConfig` for the whole application.

   `reducedMotion="always"` makes every Framer animation in the product drop
   its transforms while still cross-fading - nothing ever appears or vanishes
   abruptly, at any setting.
   ========================================================================= */

const PREFERENCES_KEY = 'ffris.preferences'

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState<Preferences>(() => ({
    ...DEFAULT_PREFERENCES,
    ...(readSession<Partial<Preferences>>(PREFERENCES_KEY) ?? {}),
  }))

  const setPreference = useCallback(
    <K extends keyof Preferences>(key: K, value: Preferences[K]) => {
      setPreferences((current) => {
        const next = { ...current, [key]: value }
        writeSession(PREFERENCES_KEY, next)
        return next
      })
    },
    [],
  )

  const reset = useCallback(() => {
    setPreferences(DEFAULT_PREFERENCES)
    writeSession(PREFERENCES_KEY, DEFAULT_PREFERENCES)
  }, [])

  const value = useMemo(
    () => ({ preferences, setPreference, reset }),
    [preferences, setPreference, reset],
  )

  return (
    <PreferencesContext value={value}>
      <MotionConfig
        reducedMotion={preferences.motion === 'reduced' ? 'always' : 'user'}
        transition={{ duration: 0.32, ease: easeStandard }}
      >
        {children}
      </MotionConfig>
    </PreferencesContext>
  )
}
