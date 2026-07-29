import { createContext, useContext } from 'react'
import type { Officer } from './types'

/* ============================================================================
   Authentication contract.

   Kept apart from the provider component so the context object and hook live
   in a module with no JSX - this keeps fast refresh working and lets any
   module read the contract without pulling in the provider tree.
   ========================================================================= */

export type AuthStatus = 'anonymous' | 'authenticating' | 'authenticated'

export interface SignInInput {
  email: string
  password: string
  remember: boolean
}

export type SignInResult =
  | { ok: true; officer: Officer }
  | { ok: false; reason: string }

export interface AuthContextValue {
  officer: Officer | null
  status: AuthStatus
  signIn: (input: SignInInput) => Promise<SignInResult>
  signOut: () => void
  /** Email remembered from the last sign-in, if the officer opted in. */
  rememberedEmail: string | null
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext)
  if (!value) {
    throw new Error('useAuth must be used inside <AuthProvider>.')
  }
  return value
}

/* -------------------------------------------------------------------------
   Credential policy.

   The only rules the client can meaningfully enforce without an identity
   service. `PASSWORD_MIN` is duplicated nowhere else - the sign-in form reads
   it from here so the message and the check can never disagree.
   ---------------------------------------------------------------------- */

export const PASSWORD_MIN = 8

/**
 * Reserved value that always fails, so the rejected state is reachable in a
 * build with no identity service behind it.
 */
export const REJECTED_PASSWORD = 'incorrect'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export function isValidEmail(value: string): boolean {
  return EMAIL_PATTERN.test(value.trim())
}
