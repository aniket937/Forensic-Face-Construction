import { createContext, useContext } from 'react'
import type { ActivityEvent, Reconstruction } from './types'
import type { CaseDraft, CaseRecord } from '@/features/investigation/types'

/* ============================================================================
   Case session contract.

   Everything here lives for the length of the tab session and is synchronised
   with the backend MongoDB store when available.
   ========================================================================= */

export interface SessionStats {
  generated: number
  investigations: number
  correctionsPending: number
  completed: number
}

/** Everything an intake supplies; the session assigns the rest. */
export type NewReconstruction = Pick<
  Reconstruction,
  'subject' | 'completeness' | 'summary' | 'description'
> &
  Partial<
    Pick<
      Reconstruction,
      | 'caseRef'
      | 'witness'
      | 'status'
      | 'imageId'
      | 'imageUrl'
      | 'matchMethod'
      | 'matchScore'
      | 'caseId'
      | 'caseTitle'
    >
  >

export interface CaseSessionValue {
  reconstructions: Reconstruction[]
  activity: ActivityEvent[]
  stats: SessionStats
  /** Files a finished reconstruction against the shift. Returns the record. */
  addReconstruction: (input: NewReconstruction) => Reconstruction
  removeReconstruction: (id: string) => void
  /** Marks a record reviewed. Used by the record detail dialog. */
  markReviewed: (id: string) => void
  /** Reloads cases and reconstructions from the backend API. */
  refreshReconstructions?: () => Promise<void>

  /* ---- Investigation currently being worked ---------------------------- */

  /**
   * The registered case the intake belongs to.
   *
   * `null` until the officer completes the case information form. The witness
   * description route is gated on this: a reconstruction that is not attached
   * to an investigation is not a record anybody can act on.
   */
  activeCase: CaseRecord | null
  /** Registers a case and makes it active. Returns the completed record. */
  registerCase: (draft: CaseDraft) => CaseRecord
  /** Closes the active case without filing anything against it. */
  clearActiveCase: () => void
  /** Identifier the next registration will be issued. */
  nextCaseId: string
}

export const CaseSessionContext = createContext<CaseSessionValue | null>(null)

export function useCaseSession(): CaseSessionValue {
  const value = useContext(CaseSessionContext)
  if (!value) {
    throw new Error('useCaseSession must be used inside <CaseSessionProvider>.')
  }
  return value
}

export function deriveStats(records: Reconstruction[]): SessionStats {
  const investigations = new Set(records.map((record) => record.caseRef))

  return {
    generated: records.length,
    investigations: investigations.size,
    correctionsPending: records.filter((record) => record.status === 'review').length,
    completed: records.filter((record) => record.status === 'finalised').length,
  }
}
