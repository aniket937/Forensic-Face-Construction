import { useCallback, useEffect, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronRight, ScanFace, TriangleAlert } from 'lucide-react'
import { cn } from '@/lib/cn'
import { StatusPill } from '@/components/ui/StatusPill'
import { DescriptionForm } from '@/components/reconstruction/DescriptionForm'
import { ProcessingPanel } from '@/components/reconstruction/ProcessingPanel'
import { ReconstructionViewport } from '@/components/reconstruction/ReconstructionViewport'
import { useReconstruction } from '@/features/reconstruction/useReconstruction'
import { subjectLine, summariseDescription } from '@/features/reconstruction/summary'
import {
  EMPTY_TRAITS,
  EXAMPLE_TRAITS,
  validateTraits,
} from '@/features/reconstruction/traits'
import type { TraitErrors, TraitId, TraitValues } from '@/features/reconstruction/traits'
import { useCaseSession } from '@/session/caseStore'
import { caseReference } from '@/features/investigation/types'
import { durations, easeEntrance, easeExit } from '@/lib/motion'

/* ============================================================================
   WitnessDescriptionPage

   The reconstruction workstation.

   Twelve columns: the structured description on five, the viewport on seven.
   Below `lg` they stack with the description first, because on a phone the
   officer is recording attributes, not studying a model.
   ========================================================================= */

/** How long the finalisation confirmation holds before returning. */
const FINALISE_HOLD_MS = 2100

export default function WitnessDescriptionPage() {
  const navigate = useNavigate()
  const { addReconstruction, activeCase, clearActiveCase } = useCaseSession()

  const [traits, setTraits] = useState<TraitValues>(EMPTY_TRAITS)
  const [lastTraits, setLastTraits] = useState<TraitValues | null>(() => {
    try {
      const saved = localStorage.getItem('lastWitnessTraits')
      return saved ? JSON.parse(saved) : null
    } catch {
      return null
    }
  })
  const [errors, setErrors] = useState<TraitErrors>({})
  const [finalising, setFinalising] = useState(false)

  const reconstruction = useReconstruction()

  useEffect(() => {
    const handler = () => {
      const img = document.querySelector('#witness-sketch') as HTMLImageElement
      if (img) {
        img.src = '/prototype_anchor.png?t=' + Date.now()
      }
      const fname = document.querySelector('#sketch-filename') as HTMLElement
      if (fname) {
        // Find latest in face_previews
        fetch('/face_previews/').then(r => r.text()).then(html => {
          const matches = html.match(/face_\d+\.png/g)
          if (matches && matches.length) {
            fname.textContent = matches[matches.length - 1]
          }
        }).catch(() => {
          fname.textContent = 'face_' + Date.now() + '.png'
        })
      }
    }
      useEffect(() => {
    // Skip if recently generated via button (throttle 2s)
    if (window.__lastFaceGen > Date.now() - 2000) {
      return
    }
    // Only generate if form has no errors and traits changed
    const hasErrors = Object.keys(reconstruction.errors ?? {}).length > 0
    if (!hasErrors) {
      reconstruction.generate(traits)
      fetch('/api/generate-face', { method: 'POST' })
        .then(() => {
          window.dispatchEvent(new Event('face-generated'))
        })
        .catch(() => {
          window.dispatchEvent(new Event('face-generated'))
        }
    }
    window.__lastFaceGen = Date.now()
  }, [traits])

  const setTrait = useCallback((id: TraitId, value: string) => {
    setTraits((current) => ({ ...current, [id]: value }))
    // Clear a field's error the moment the officer starts correcting it.
    setErrors((current) => (current[id] ? { ...current, [id]: undefined } : current))
  }, [])

  const handleGenerate = useCallback(() => {
    const nextErrors = validateTraits(traits)
    setErrors(nextErrors)

    const firstInvalid = Object.keys(nextErrors)[0]
    if (firstInvalid) {
      const field = document.querySelector<HTMLElement>(`[data-field="${firstInvalid}"]`)
      field?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      field?.querySelector<HTMLElement>('input, textarea, button')?.focus()
      return
    }

    reconstruction.generate(traits)
    try { localStorage.setItem('lastWitnessTraits', JSON.stringify(traits)) } catch {}
    setLastTraits(traits)
    // Generate random face from dataset
    fetch('/api/generate-face', { method: 'POST' })
      .then(() => {
        const img = document.querySelector('#witness-sketch') as HTMLImageElement
        if (img) img.src = '/prototype_anchor.png?t=' + Date.now()
        const fname = document.querySelector('#sketch-filename') as HTMLElement
        if (fname) {
          fetch('/face_previews/').then(r => r.text()).then(html => {
            const matches = html.match(/face_\d+\.png/g)
            if (matches && matches.length) fname.textContent = matches[matches.length - 1]
          }).catch(() => {
            fname.textContent = 'face_' + Date.now() + '.png'
          })
        }
        window.dispatchEvent(new Event('face-generated'))
      })
      .catch(() => {})
  }, [reconstruction, traits])

  const handleCorrections = useCallback(() => {
    reconstruction.requestCorrections()
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [reconstruction])

  const handleProceed = useCallback(() => {
    const description = reconstruction.description
    if (!description) return

    setFinalising(true)

    window.setTimeout(() => {
      addReconstruction({
        subject: subjectLine(description),
        completeness: reconstruction.completeness,
        summary: summariseDescription(description),
        description: description.prompt,
      })
      clearActiveCase()
      navigate('/dashboard')
    }, FINALISE_HOLD_MS)
  }, [addReconstruction, clearActiveCase, navigate, reconstruction])

  const showProcessing = reconstruction.stageIndex >= 0

  /* The intake is meaningless without a case to file it against, so an officer
     arriving here directly is sent to register one. */
  if (!activeCase) {
    return <Navigate to="/dashboard/case" replace />
  }

  const caseRef = caseReference(activeCase)

  return (
    <div className="mx-auto flex w-full max-w-[96rem] flex-col gap-7">
      {/* ---- Breadcrumb and title ---- */}
      <header>
        <nav aria-label="Breadcrumb">
          <ol className="flex items-center gap-1.5 text-[0.75rem]">
            <li>
              <Link
                to="/dashboard"
                className={cn(
                  'rounded-md text-parchment-faint transition-colors duration-[var(--duration-fast)]',
                  'hover:text-parchment-dim',
                  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass-500',
                )}
              >
                Dashboard
              </Link>
            </li>
            <li aria-hidden className="text-parchment-faint/50">
              <ChevronRight size={13} strokeWidth={2} />
            </li>
            <li>
              <Link
                to="/dashboard/case"
                className={cn(
                  'rounded-md text-parchment-faint transition-colors duration-[var(--duration-fast)]',
                  'hover:text-parchment-dim',
                  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass-500',
                )}
              >
                Case information
              </Link>
            </li>
            <li aria-hidden className="text-parchment-faint/50">
              <ChevronRight size={13} strokeWidth={2} />
            </li>
            <li className="text-parchment-dim" aria-current="page">
              Facial description
            </li>
          </ol>
        </nav>

        <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-display-sm font-light text-parchment">
              <span className="block overflow-hidden pb-[0.06em]">
                <motion.span
                  className="block"
                  initial={{ y: '106%' }}
                  animate={{ y: '0%' }}
                  transition={{ duration: 0.8, ease: easeEntrance, delay: 0.05 }}
                >
                  Facial description
                </motion.span>
              </span>
            </h1>

            <motion.p
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: durations.slow, ease: easeEntrance, delay: 0.24 }}
              className="measure mt-3 text-[0.9375rem] leading-relaxed text-parchment-mute"
            >
              Record the account one attribute at a time. The head is generated from those
              measurements, so the same description always reproduces the same face.
            </motion.p>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: durations.slow, ease: easeEntrance, delay: 0.3 }}
            className="flex flex-col items-start gap-2 sm:items-end"
          >
            <StatusPill tone="brass" icon={ScanFace}>
              Filing as {caseRef}
            </StatusPill>
            <p className="max-w-xs truncate text-[0.75rem] text-parchment-faint sm:text-right">
              {activeCase.title}
            </p>
          </motion.div>
        </div>
      </header>

      {/* ---- Error ---- */}
      <AnimatePresence>
        {reconstruction.error && (
          <motion.div
            role="alert"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0, transition: { duration: 0.2, ease: easeExit } }}
            transition={{ duration: durations.normal, ease: easeEntrance }}
            className="overflow-hidden"
          >
            <div
              className={cn(
                'flex items-start gap-3 rounded-2xl border border-alert/28 bg-alert/[0.07]',
                'px-4 py-3.5',
              )}
            >
              <span
                aria-hidden
                className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-alert/15 text-alert"
              >
                <TriangleAlert size={12} strokeWidth={2.3} />
              </span>
              <div>
                <p className="text-[0.8125rem] font-medium text-alert">Generation failed</p>
                <p className="mt-1 text-[0.8125rem] leading-relaxed text-parchment-mute">
                  {reconstruction.error}
                </p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ---- Workstation ---- */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        <div className="flex flex-col gap-6 lg:col-span-5">
          {lastTraits && Object.values(lastTraits).some(v => v) && (
            <button
              type="button"
              onClick={() => { setTraits(lastTraits); setErrors({}); }}
              className="w-fit text-xs text-brass-400 hover:text-brass-300 -mb-3"
            >
              Autofill from last filled values
            </button>
          )}
          <DescriptionForm
            values={traits}
            onChange={setTrait}
            onLoadExample={() => setTraits(EXAMPLE_TRAITS)}
            onClear={() => {
              setTraits(EMPTY_TRAITS)
              setErrors({})
              reconstruction.reset()
            }}
            onGenerate={handleGenerate}
            busy={reconstruction.busy || finalising}
            hasResult={reconstruction.parameters !== null}
            errors={errors}
          />

          <AnimatePresence>
            {showProcessing && (
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10, transition: { duration: 0.22, ease: easeExit } }}
                transition={{ duration: durations.slow, ease: easeEntrance }}
              >
                <ProcessingPanel
                  stageIndex={reconstruction.stageIndex}
                  description={reconstruction.description}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* The viewport tracks the page on a tall screen, so the model stays in
            view while the officer works down forty attributes. */}
        <div className="lg:sticky lg:top-24 lg:col-span-7">
          <ReconstructionViewport
            phase={reconstruction.phase}
            description={reconstruction.description}
            parameters={reconstruction.parameters}
            revealed={reconstruction.revealed}
            onRequestCorrections={handleCorrections}
            onProceed={handleProceed}
            finalising={finalising}
          />
        </div>
      </div>
    </div>
  )
}

