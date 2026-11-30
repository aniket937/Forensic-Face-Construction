import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { CaseSessionContext, deriveStats } from './caseStore'
import type { NewReconstruction } from './caseStore'
import { useAuth } from './authStore'
import type { ActivityEvent, Reconstruction, ReconstructionStatus } from './types'
import { caseReference, witnessLine } from '@/features/investigation/types'
import type { CaseDraft, CaseRecord } from '@/features/investigation/types'
import { nextCaseId } from '@/features/investigation/validation'
import { caseService } from '@/services/caseService'

/* ============================================================================
   CaseSessionProvider

   Holds the reconstructions and the duty log for the current shift.
   Synchronises with MongoDB cases to display all recently generated faces.
   ========================================================================= */

const MINUTE = 60_000

/** Records the officer's shift opens with, complete with real reference images. */
function seedReconstructions(signedInAt: number): Reconstruction[] {
  return [
    {
      id: 'rec-seed-1',
      caseRef: 'FIR-2026/041',
      subject: 'Male with Short Hair and Massive Full Beard (Sardar Look)',
      witness: 'Jaswinder Singh - shopkeeper',
      createdAt: signedInAt - 28 * MINUTE,
      status: 'review',
      seed: 4821,
      completeness: 0.98,
      imageId: 'M-006',
      imageUrl: '/api/face-previews/M-006/file',
      matchMethod: 'exact_alias',
      matchScore: 1.0,
      description: 'Adult male with short dark hair, a dense heavy full beard and connected mustache covering the chin, cheeks, and jawline completely.',
      summary: ['Matched ID: M-006', 'Method: exact_alias (100% confidence)', 'Folder: M (male)'],
    },
    {
      id: 'rec-seed-2',
      caseRef: 'FIR-2026/039',
      subject: 'Female with Long Parted Hair and Gentle Smile',
      witness: 'Ritu Verma - commuter',
      createdAt: signedInAt - 1 * 60 * MINUTE - 14 * MINUTE,
      status: 'finalised',
      seed: 1174,
      completeness: 0.94,
      imageId: 'K-001',
      imageUrl: '/api/face-previews/K-001/file',
      matchMethod: 'canonical_match',
      matchScore: 0.98,
      description: 'Young female with long dark hair cascading past both shoulders, parted cleanly in the center, delicate arched eyebrows.',
      summary: ['Matched ID: K-001', 'Method: canonical_match (98% confidence)', 'Folder: K (female)'],
    },
    {
      id: 'rec-seed-3',
      caseRef: 'FIR-2026/035',
      subject: 'Bald Male with Thick Mustache and Intense Gaze',
      witness: 'Rajesh Kumar - security officer',
      createdAt: signedInAt - 3 * 60 * MINUTE - 41 * MINUTE,
      status: 'draft',
      seed: 9036,
      completeness: 0.91,
      imageId: 'V-001',
      imageUrl: '/api/face-previews/V-001/file',
      matchMethod: 'canonical_match',
      matchScore: 0.95,
      description: 'Adult male with a completely bald or shaved head, clean-shaven jaw and cheeks, prominent thick dark mustache, straight eyebrows.',
      summary: ['Matched ID: V-001', 'Method: canonical_match (95% confidence)', 'Folder: V (male)'],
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
        detail: `Facial features & beard · ${record.caseRef}`,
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

  const seededFor = useRef<string | null>(null)

  const refreshReconstructions = useCallback(async () => {
    try {
      const cases = await caseService.listCases()
      if (!Array.isArray(cases) || cases.length === 0) return

      const dbRecords: Reconstruction[] = cases
        .filter((c) => Boolean(c.matchedImageUrl || c.matchedImageId || c.witnessDescription))
        .map((c) => {
          const createdAt = c.registeredAt ? new Date(c.registeredAt).getTime() : Date.now()
          return {
            id: `db-case-${c.caseId}`,
            caseRef: c.firNumber || c.caseId,
            subject: c.title || `Investigation ${c.caseId}`,
            witness: c.witnessName
              ? `${c.witnessName} (${c.witnessRelationship || 'eyewitness'})`
              : 'Recorded Eyewitness',
            createdAt,
            status: (c.status === 'finalised' || c.status === 'closed'
              ? 'finalised'
              : 'review') as ReconstructionStatus,
            seed:
              Math.abs(
                c.caseId.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0),
              ) % 10000,
            completeness: c.matchScore
              ? Math.min(1, Math.max(0.1, c.matchScore))
              : 0.9,
            summary: [
              c.matchedImageId ? `Matched ID: ${c.matchedImageId}` : '',
              c.matchMethod
                ? `Method: ${c.matchMethod} (${Math.round((c.matchScore ?? 1) * 100)}%)`
                : '',
              c.crimeType ? `Crime: ${c.crimeType}` : '',
              c.location ? `Location: ${c.location}` : '',
            ].filter(Boolean),
            description: c.matchedPrompt || c.witnessDescription || undefined,
            caseId: c.caseId,
            caseTitle: c.title,
            imageId: c.matchedImageId || undefined,
            imageUrl: c.matchedImageUrl || undefined,
            matchMethod: c.matchMethod || undefined,
            matchScore: c.matchScore || undefined,
          }
        })

      if (dbRecords.length > 0) {
        setReconstructions((prev) => {
          // Merge keeping any session records that aren't yet in dbRecords
          const dbIds = new Set(dbRecords.map((r) => r.id))
          const existingUnique = prev.filter((r) => !dbIds.has(r.id))
          return [...dbRecords, ...existingUnique].sort((a, b) => b.createdAt - a.createdAt)
        })
      }
    } catch (err) {
      console.warn('Could not sync database cases:', err)
    }
  }, [])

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

    // Pull real database cases from MongoDB
    refreshReconstructions()
  }, [officer, refreshReconstructions])

  const appendActivity = useCallback((event: Omit<ActivityEvent, 'id' | 'at'>) => {
    setActivity((current) => [
      { ...event, id: `event-${Date.now()}-${current.length}`, at: Date.now() },
      ...current,
    ])
  }, [])

  /* ---- Investigation currently being worked ---------------------------- */

  const [activeCase, setActiveCase] = useState<CaseRecord | null>(null)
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

  useEffect(() => {
    setActiveCase(null)
    setIssuedCaseIds([])
  }, [officer])

  const addReconstruction = useCallback(
    (input: NewReconstruction): Reconstruction => {
      const createdAt = Date.now()

      const record: Reconstruction = {
        id: `rec-${createdAt}`,
        caseRef:
          input.caseRef ?? (activeCase ? caseReference(activeCase) : 'Unlinked'),
        subject: input.subject,
        witness:
          input.witness ?? (activeCase ? witnessLine(activeCase) : 'Witness not recorded'),
        createdAt,
        status: input.status ?? 'review',
        seed: createdAt % 10000,
        completeness: input.completeness,
        summary: input.summary,
        description: input.description,
        caseId: activeCase?.caseId ?? input.caseId,
        caseTitle: activeCase?.title ?? input.caseTitle,
        imageId: input.imageId,
        imageUrl: input.imageUrl,
        matchMethod: input.matchMethod,
        matchScore: input.matchScore,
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
        current.map((item) => {
          if (item.id !== id) return item
          const updated: Reconstruction = { ...item, status: 'finalised' }
          appendActivity({
            kind: 'finalised',
            title: 'Reconstruction finalised',
            detail: `Attached to ${item.caseRef}`,
          })
          return updated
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
      refreshReconstructions,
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
      refreshReconstructions,
      activeCase,
      registerCase,
      clearActiveCase,
      nextCaseIdValue,
    ],
  )

  return <CaseSessionContext.Provider value={value}>{children}</CaseSessionContext.Provider>
}
