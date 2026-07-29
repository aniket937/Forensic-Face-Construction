import { useCallback, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { AuthContext, REJECTED_PASSWORD } from './authStore'
import type { AuthStatus, SignInInput, SignInResult } from './authStore'
import { resolveOfficer } from './officers'
import type { Officer } from './types'
import { readSession, writeSession, clearSession } from './storage'

/* ============================================================================
   AuthProvider

   Holds the officer session for the tab.

   There is no identity service in this build. `signIn` therefore performs the
   full lifecycle a real one would - latency, acceptance, rejection - against a
   local rule, and is the single function that changes when one is connected.
   Everything downstream (route guards, the header, the greeting) is already
   what production needs.
   ========================================================================= */

const SESSION_KEY = 'ffris.officer'
const REMEMBER_KEY = 'ffris.remembered-email'

/**
 * Simulated round trip to the identity service. Long enough for the pending
 * state to register as real work, short enough that the whole sign-in - verify,
 * confirm, transition - stays under three seconds.
 */
const AUTH_LATENCY_MS = 1200

export function AuthProvider({ children }: { children: ReactNode }) {
  const [officer, setOfficer] = useState<Officer | null>(() =>
    readSession<Officer>(SESSION_KEY),
  )
  const [status, setStatus] = useState<AuthStatus>(() =>
    readSession<Officer>(SESSION_KEY) ? 'authenticated' : 'anonymous',
  )
  const [rememberedEmail] = useState<string | null>(() =>
    readSession<string>(REMEMBER_KEY),
  )

  const signIn = useCallback(
    async ({ email, password, remember }: SignInInput): Promise<SignInResult> => {
      setStatus('authenticating')

      await new Promise((resolve) => setTimeout(resolve, AUTH_LATENCY_MS))

      if (password.trim().toLowerCase() === REJECTED_PASSWORD) {
        setStatus('anonymous')
        return {
          ok: false,
          reason:
            'Those credentials were not recognised. Check the address and passphrase, then try again.',
        }
      }

      const nextOfficer = resolveOfficer(email)

      setOfficer(nextOfficer)
      setStatus('authenticated')
      writeSession(SESSION_KEY, nextOfficer)

      if (remember) {
        writeSession(REMEMBER_KEY, nextOfficer.email)
      } else {
        clearSession(REMEMBER_KEY)
      }

      return { ok: true, officer: nextOfficer }
    },
    [],
  )

  const signOut = useCallback(() => {
    setOfficer(null)
    setStatus('anonymous')
    clearSession(SESSION_KEY)
  }, [])

  const value = useMemo(
    () => ({ officer, status, signIn, signOut, rememberedEmail }),
    [officer, status, signIn, signOut, rememberedEmail],
  )

  return <AuthContext value={value}>{children}</AuthContext>
}
