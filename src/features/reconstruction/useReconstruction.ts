import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { applicableSteps } from '@/components/visual/head/assembly'
import type { AssemblyStep } from '@/components/visual/head/assembly'
import type { HeadParameters } from '@/components/visual/head/headParameters'
import { getReconstructionService } from './reconstructionService'
import type { ResolvedDescription } from './traitPrompt'
import type { TraitValues } from './traits'

/* ============================================================================
   useReconstruction

   The generation state machine: read the structured description, resolve it,
   derive the anthropometry, then assemble the head feature by feature.

   The pacing is the point. A result that appeared instantly would tell the
   officer nothing about what the system understood, so each stage is held long
   enough to read and each feature lands separately.
   ========================================================================= */

export type ReconstructionPhase = 'idle' | 'analysing' | 'assembling' | 'complete'

export const PROCESSING_STAGES = [
  'Reading structured description',
  'Resolving unstated attributes',
  'Deriving cranial measurements',
  'Generating skull and soft tissue',
  'Applying facial features',
] as const

/** Beat between two features landing. */
const ASSEMBLY_INTERVAL_MS = 420

export interface ReconstructionState {
  phase: ReconstructionPhase
  /** Index into `PROCESSING_STAGES`, or -1 before anything has run. */
  stageIndex: number
  description: ResolvedDescription | null
  parameters: HeadParameters | null
  completeness: number
  revealed: ReadonlySet<AssemblyStep>
  error: string | null
  busy: boolean
  generate: (traits: TraitValues) => void
  /** Returns to editing without discarding the head on screen. */
  requestCorrections: () => void
  reset: () => void
}

export function useReconstruction(): ReconstructionState {
  const service = useMemo(getReconstructionService, [])

  const [phase, setPhase] = useState<ReconstructionPhase>('idle')
  const [stageIndex, setStageIndex] = useState(-1)
  const [description, setDescription] = useState<ResolvedDescription | null>(null)
  const [parameters, setParameters] = useState<HeadParameters | null>(null)
  const [completeness, setCompleteness] = useState(0)
  const [revealed, setRevealed] = useState<ReadonlySet<AssemblyStep>>(new Set())
  const [error, setError] = useState<string | null>(null)

  /* Every async run carries a token. A run whose token is stale on resume has
     been superseded or unmounted and must not touch state. */
  const runToken = useRef(0)

  useEffect(
    () => () => {
      runToken.current += 1
    },
    [],
  )

  const generate = useCallback(
    (traits: TraitValues) => {
      const token = (runToken.current += 1)
      const alive = () => runToken.current === token
      const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

      const run = async () => {
        setError(null)
        setPhase('analysing')
        setStageIndex(0)

        const analysis = service.analyse({ traits })

        try {
          await wait(420)
          if (!alive()) return
          setStageIndex(1)

          const result = await analysis
          if (!alive()) return

          setDescription(result.description)
          setCompleteness(result.completeness)

          await wait(380)
          if (!alive()) return
          setStageIndex(2)

          await wait(460)
          if (!alive()) return

          /* The skull appears complete, with the neck and shoulders, before any
             feature is applied. It is the reconstruction, not an attachment. */
          setStageIndex(3)
          setParameters(result.parameters)
          setRevealed(new Set())
          setPhase('assembling')

          await wait(520)
          if (!alive()) return
          setStageIndex(4)

          for (const step of applicableSteps(result.parameters)) {
            await wait(ASSEMBLY_INTERVAL_MS)
            if (!alive()) return
            setRevealed((current) => new Set(current).add(step))
          }

          await wait(520)
          if (!alive()) return
          setPhase('complete')
        } catch (cause) {
          if (!alive()) return
          setPhase('idle')
          setStageIndex(-1)
          setError(
            cause instanceof Error
              ? cause.message
              : 'The description could not be processed. Try again.',
          )
        }
      }

      void run()
    },
    [service],
  )

  const requestCorrections = useCallback(() => {
    // Cancel any run in flight, but leave the head standing: the officer is
    // amending a description, not starting over.
    runToken.current += 1
    setPhase('idle')
    setStageIndex(-1)
  }, [])

  const reset = useCallback(() => {
    runToken.current += 1
    setPhase('idle')
    setStageIndex(-1)
    setDescription(null)
    setParameters(null)
    setCompleteness(0)
    setRevealed(new Set())
    setError(null)
  }, [])

  return {
    phase,
    stageIndex,
    description,
    parameters,
    completeness,
    revealed,
    error,
    busy: phase === 'analysing' || phase === 'assembling',
    generate,
    requestCorrections,
    reset,
  }
}
