import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { CaseSessionContext, deriveStats } from './caseStore'
import type { NewReconstruction } from './caseStore'
import { useAuth } from './authStore'
import type { ActivityEvent, Reconstruction } from './types'
import { caseReference, witnessLine } from '@/features/investigation/types'
import type { CaseDraft, CaseRecord } from '@/features/investigation/types'
import { nextCaseId } from '@/features/investigation/validation'

/* ============================================================================
   CaseSessionProvider

   Holds the reconstructions and the duty log for the current shift.

   The shift opens with a small set of records so the dashboard can be
   evaluated in its populated state; deleting them all reaches the empty state.
   Nothing is persisted - signing out discards the lot, which is what "current
   session only, no database" means in practice.
   ========================================================================= */

const MINUTE = 60_000

/** Records the officer's shift opens with. Times are relative to sign-in. */
function seedReconstructions(signedInAt: number): Reconstruction[] {
  return [
    {
      id: 'rec-3',
      caseRef: 'FIR-2291/26',
      subject: 'Unidentified male, approx. 30-35',
      witness: 'Witness B - shopkeeper',
      createdAt: signedInAt - 38 * MINUTE,
      status: 'review',
      seed: 4821,
      completeness: 0.82,
    },
    {
      id: 'rec-2',
      caseRef: 'FIR-2288/26',
      subject: 'Unidentified female, approx. 25-30',
      witness: 'Witness A - commuter',
      createdAt: signedInAt - 2 * 60 * MINUTE - 14 * MINUTE,
      status: 'finalised',
      seed: 1174,
      completeness: 0.94,
    },
    {
      id: 'rec-1',
      caseRef: 'FIR-2288/26',
      subject: 'Unidentified male, approx. 45-50',
      witness: 'Witness C - security staff',
      createdAt: signedInAt - 3 * 60 * MINUTE - 41 * MINUTE,
      status: 'draft',
      seed: 9036,
      completeness: 0.57,
    },
  ]
}

function seedActivity(signedInAt: number, records: Reconstruction[]): ActivityEvent[] {
  const events: ActivityEvent[] = records.flatMap((record) => {
    const base: ActivityEvent[] = [
      {
        id: `${record.id}-description`,
        at: record.createdAt - 9 * MINUTE,
        kind: 'description',
        title: 'Witness description captured',
        detail: `${record.witness} · ${record.caseRef}`,
      },
      {
        id: `${record.id}-reconstruction`,
        at: record.createdAt,
        kind: 'reconstruction',
        title: 'Face reconstructed',
        detail: `${record.subject} · ${record.caseRef}`,
      },
    ]

    if (record.status === 'finalised') {
      base.push({
        id: `${record.id}-finalised`,
        at: record.createdAt + 17 * MINUTE,
        kind: 'finalised',
        title: 'Reconstruction finalised',
        detail: `Attached to ${record.caseRef}`,
      })
    }

    if (record.status === 'review') {
      base.push({
        id: `${record.id}-revision`,
        at: record.createdAt + 6 * MINUTE,
        kind: 'revision',
        title: 'Correction requested',
        detail: `Jaw line and hairline · ${record.caseRef}`,
      })
    }

    return base
  })

  events.push({
    id: 'session-auth',
    at: signedInAt,
    kind: 'auth',
    title: 'Officer signed in',
    detail: 'Investigation portal session opened',
  })

  return events.sort((a, b) => b.at - a.at)
}

export function CaseSessionProvider({ children }: { children: ReactNode }) {
  const { officer } = useAuth()

  const [reconstructions, setReconstructions] = useState<Reconstruction[]>([])
  const [activity, setActivity] = useState<ActivityEvent[]>([])

  // Seed once per sign-in. Keyed on the badge so switching officer re-seeds,
  // while a re-render or route change never disturbs the shift log.
  const seededFor = useRef<string | null>(null)

  useEffect(() => {
    if (!officer) {
      seededFor.current = null
      setReconstructions([])
      setActivity([])
      return
    }

    if (seededFor.current === officer.badgeId) return
    seededFor.current = officer.badgeId

    const signedInAt = Date.now()
    const records = seedReconstructions(signedInAt)

    setReconstructions(records)
    setActivity(seedActivity(signedInAt, records))
  }, [officer])

  const appendActivity = useCallback((event: Omit<ActivityEvent, 'id' | 'at'>) => {
    setActivity((current) => [
      { ...event, id: `event-${Date.now()}-${current.length}`, at: Date.now() },
      ...current,
    ])
  }, [])

  /* ---- Investigation currently being worked ---------------------------- */

  const [activeCase, setActiveCase] = useState<CaseRecord | null>(null)
  /** Every case identifier issued this session, so numbering never repeats. */
  const [issuedCaseIds, setIssuedCaseIds] = useState<string[]>([])

  const nextCaseIdValue = useMemo(() => nextCaseId(issuedCaseIds), [issuedCaseIds])

  const registerCase = useCallback(
    (draft: CaseDraft): CaseRecord => {
      const record: CaseRecord = {
        ...draft,
        caseId: nextCaseId(issuedCaseIds),
        investigatingOfficer: officer ? `${officer.rank} ${officer.name}` : 'Unassigned',
        officerBadgeId: officer?.badgeId ?? '',
        registeredAt: Date.now(),
      }

      setIssuedCaseIds((current) => [...current, record.caseId])
      setActiveCase(record)

      appendActivity({
        kind: 'description',
        title: 'Investigation registered',
        detail: `${record.title} · ${caseReference(record)}`,
      })

      return record
    },
    [issuedCaseIds, officer, appendActivity],
  )

  const clearActiveCase = useCallback(() => setActiveCase(null), [])

  /* Signing out, or switching officer, closes the open investigation with the
     rest of the session. Case identifiers restart with the new shift. */
  useEffect(() => {
    setActiveCase(null)
    setIssuedCaseIds([])
  }, [officer])

  const addReconstruction = useCallback(
    (input: NewReconstruction): Reconstruction => {
      const createdAt = Date.now()

      /* A reconstruction is always filed against the registered case. The
         explicit inputs exist only so a caller can override for a record that
         did not come through the intake. */
      const record: Reconstruction = {
        id: `rec-${createdAt}`,
        caseRef:
          input.caseRef ?? (activeCase ? caseReference(activeCase) : 'Unlinked'),
        subject: input.subject,
        witness:
          input.witness ?? (activeCase ? witnessLine(activeCase) : 'Witness not recorded'),
        createdAt,
        status: input.status ?? 'review',
        // Derived from the record id so the thumbnail is stable for its life.
        seed: createdAt % 10000,
        completeness: input.completeness,
        summary: input.summary,
        description: input.description,
        caseId: activeCase?.caseId,
        caseTitle: activeCase?.title,
      }

      setReconstructions((current) => [record, ...current])

      appendActivity({
        kind: 'description',
        title: 'Witness description captured',
        detail: `${record.witness} · ${record.caseRef}`,
      })
      appendActivity({
        kind: 'reconstruction',
        title: 'Face reconstructed',
        detail: `${record.subject} · ${record.caseRef}`,
      })

      return record
    },
    [activeCase, appendActivity],
  )

  const removeReconstruction = useCallback(
    (id: string) => {
      setReconstructions((current) => {
        const record = current.find((item) => item.id === id)
        if (record) {
          appendActivity({
            kind: 'removal',
            title: 'Reconstruction removed',
            detail: `${record.subject} · ${record.caseRef}`,
          })
        }
        return current.filter((item) => item.id !== id)
      })
    },
    [appendActivity],
  )

  const markReviewed = useCallback(
    (id: string) => {
      setReconstructions((current) =>
        current.map((record) => {
          if (record.id !== id || record.status === 'finalised') return record

          appendActivity({
            kind: 'finalised',
            title: 'Reconstruction finalised',
            detail: `Attached to ${record.caseRef}`,
          })

          return { ...record, status: 'finalised' }
        }),
      )
    },
    [appendActivity],
  )

  const stats = useMemo(() => deriveStats(reconstructions), [reconstructions])

  const value = useMemo(
    () => ({
      reconstructions,
      activity,
      stats,
      addReconstruction,
      removeReconstruction,
      markReviewed,
      activeCase,
      registerCase,
      clearActiveCase,
      nextCaseId: nextCaseIdValue,
    }),
    [
      reconstructions,
      activity,
      stats,
      addReconstruction,
      removeReconstruction,
      markReviewed,
      activeCase,
      registerCase,
      clearActiveCase,
      nextCaseIdValue,
    ],
  )

  return <CaseSessionContext value={value}>{children}</CaseSessionContext>
}
