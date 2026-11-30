import { useCallback, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  ArrowRight,
  ChevronRight,
  FolderPlus,
  TriangleAlert,
} from 'lucide-react'
import { cn } from '@/lib/cn'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { StatusPill } from '@/components/ui/StatusPill'
import { TextField, TextareaField } from '@/components/ui/TextField'
import { Select } from '@/components/ui/Select'
import type { SelectOption } from '@/components/ui/Select'
import { useAuth } from '@/session/authStore'
import { useCaseSession } from '@/session/caseStore'
import {
  CRIME_TYPE_LABEL,
  WITNESS_RELATIONSHIP_DETAIL,
  WITNESS_RELATIONSHIP_LABEL,
} from '@/features/investigation/types'
import type {
  CaseDraft,
  CrimeType,
  WitnessRelationship,
} from '@/features/investigation/types'
import { todayIso, validateCase } from '@/features/investigation/validation'
import type { CaseFieldErrors } from '@/features/investigation/validation'
import { caseService } from '@/services/caseService'
import { durations, easeEntrance, easeExit } from '@/lib/motion'

/* ============================================================================
   CaseInformationPage

   Registration of the investigation, before any reconstruction work starts.

   A likeness that is not attached to a case is not evidence of anything, so
   this step is mandatory rather than a convenience: the witness description
   route is gated on a registered case, and every reconstruction produced in
   the session is filed against it.

   The form is two columns on a wide screen and one below `sm`, grouped into
   three sections so an officer works down it in the order the information
   arrives: what happened, who is handling it, who saw it.
   ========================================================================= */

const CRIME_TYPE_OPTIONS: SelectOption<CrimeType>[] = (
  Object.keys(CRIME_TYPE_LABEL) as CrimeType[]
).map((value) => ({ value, label: CRIME_TYPE_LABEL[value] }))

const RELATIONSHIP_OPTIONS: SelectOption<WitnessRelationship>[] = (
  Object.keys(WITNESS_RELATIONSHIP_LABEL) as WitnessRelationship[]
).map((value) => ({
  value,
  label: WITNESS_RELATIONSHIP_LABEL[value],
  detail: WITNESS_RELATIONSHIP_DETAIL[value],
}))

const EMPTY_DRAFT: CaseDraft = {
  firNumber: '',
  title: '',
  crimeType: '' as CrimeType,
  incidentDate: '',
  incidentTime: '',
  location: '',
  policeStation: '',
  witnessName: '',
  witnessRelationship: '' as WitnessRelationship,
  notes: '',
}

export default function CaseInformationPage() {
  const navigate = useNavigate()
  const { officer } = useAuth()
  const { registerCase, nextCaseId, activeCase } = useCaseSession()

  /* Held for the life of the page so the identifier the officer sees at the
     top is the one the case is actually registered under. */
  const [caseId] = useState(nextCaseId)

  const [draft, setDraft] = useState<CaseDraft>(() => ({
    ...EMPTY_DRAFT,
    policeStation: officer?.station ?? '',
  }))

  const [errors, setErrors] = useState<CaseFieldErrors>({})
  const [submitted, setSubmitted] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [lastCase, setLastCase] = useState<Partial<CaseDraft> | null>(() => {
    try {
      const saved = localStorage.getItem('lastCaseInfo')
      return saved ? JSON.parse(saved) : null
    } catch {
      return null
    }
  })

  const set = useCallback(
    <K extends keyof CaseDraft>(
      key: K,
      valueOrEvent: CaseDraft[K] | React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
    ) => {
      const value =
        typeof valueOrEvent === 'object' && valueOrEvent !== null && 'target' in valueOrEvent
          ? (valueOrEvent.target.value as CaseDraft[K])
          : (valueOrEvent as CaseDraft[K])
      setDraft((current) => ({ ...current, [key]: value }))
      setErrors((current) => (current[key] ? { ...current, [key]: undefined } : current))
    },
    [],
  )

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSubmitted(true)

    const nextErrors = validateCase(draft)
    setErrors(nextErrors)

    const firstInvalid = Object.keys(nextErrors)[0]
    if (firstInvalid) {
      const field = document.querySelector<HTMLElement>(`[data-field="${firstInvalid}"]`)
      field?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      field?.querySelector<HTMLElement>('input, textarea, button')?.focus()
      return
    }

    setIsSubmitting(true)

    try {
      localStorage.setItem('lastCaseInfo', JSON.stringify(draft))
    } catch {}
    setLastCase(draft)

    const record = registerCase(draft)

    try {
      await caseService.createCase(record)
    } catch (err) {
      console.warn('Backend database sync note (case saved in session):', err)
    } finally {
      setIsSubmitting(false)
      navigate('/dashboard/witness')
    }
  }

  const handleUseActiveCase = () => {
    navigate('/dashboard/witness')
  }

  if (!officer) return null

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-7">
      {lastCase && Object.values(lastCase).some((v) => v) && (
        <button
          type="button"
          onClick={() => {
            setDraft({ ...EMPTY_DRAFT, ...lastCase } as CaseDraft)
            setErrors({})
          }}
          className="w-fit text-xs text-brass-400 hover:text-brass-300 -mb-2 cursor-pointer"
        >
          Autofill from last filled values
        </button>
      )}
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
            <li className="text-parchment-dim" aria-current="page">
              Case information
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
                  Case registration
                </motion.span>
              </span>
            </h1>

            <motion.p
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: durations.slow, ease: easeEntrance, delay: 0.24 }}
              className="measure mt-3 text-[0.9375rem] leading-relaxed text-parchment-mute"
            >
              Every reconstruction produced during this shift is attached to this case file.
              FIR reference and incident details are locked once the witness statement begins.
            </motion.p>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: durations.slow, ease: easeEntrance, delay: 0.3 }}
            className="flex flex-col items-start gap-2 sm:items-end"
          >
            <StatusPill tone="brass" icon={FolderPlus}>
              Case ID · {caseId}
            </StatusPill>
            <p className="text-[0.75rem] text-parchment-faint">
              Warrant allocated at session start
            </p>
          </motion.div>
        </div>
      </header>

      {/* ---- Re-use active case banner ---- */}
      {activeCase && (
        <Card className="flex flex-col items-start justify-between gap-4 border-brass-500/25 bg-ember-800/20 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <span
              aria-hidden
              className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-xl bg-ember-700/50 text-brass-300 ring-1 ring-brass-300/20 ring-inset"
            >
              <FolderPlus size={15} strokeWidth={1.8} />
            </span>
            <div>
              <p className="text-sm font-medium text-parchment">
                You already have an active investigation open
              </p>
              <p className="mt-0.5 text-xs text-parchment-mute">
                FIR {activeCase.firNumber || activeCase.caseId} · {activeCase.title}. You can continue straight to the witness intake.
              </p>
            </div>
          </div>

          <Button
            size="sm"
            variant="secondary"
            iconAfter={ArrowRight}
            onClick={handleUseActiveCase}
            className="shrink-0"
          >
            Continue with {activeCase.firNumber || activeCase.caseId}
          </Button>
        </Card>
      )}

      {/* ---- Form ---- */}
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-6">
        {/* Section 1: Incident */}
        <Card>
          <SectionHeader
            step="01"
            title="Incident details"
            description="The First Information Report and what took place."
          />

          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">
            <TextField
              label="FIR reference"
              value={draft.firNumber}
              onChange={(e) => set('firNumber', e)}
              error={errors.firNumber}
              placeholder="e.g. FIR-2026-0842"
              hint="Official reference under which the complaint is registered"
              data-field="firNumber"
            />

            <Select
              label="Crime category"
              required
              options={CRIME_TYPE_OPTIONS}
              value={draft.crimeType}
              onChange={(value) => set('crimeType', value as CrimeType)}
              error={errors.crimeType}
              placeholder="Select category"
              data-field="crimeType"
            />

            <div className="sm:col-span-2">
              <TextField
                label="Case title"
                required
                value={draft.title}
                onChange={(e) => set('title', e)}
                error={errors.title}
                placeholder="e.g. Armed robbery at commercial premises, Ward 4"
                hint="One-line summary for identification in the portal records"
                data-field="title"
              />
            </div>

            <TextField
              type="date"
              label="Incident date"
              required
              value={draft.incidentDate}
              onChange={(e) => set('incidentDate', e)}
              error={errors.incidentDate}
              max={todayIso()}
              data-field="incidentDate"
            />

            <TextField
              type="time"
              label="Approximate time"
              required
              value={draft.incidentTime}
              onChange={(e) => set('incidentTime', e)}
              error={errors.incidentTime}
              hint="Approximate 24-hour time of incident (HH:MM)"
              data-field="incidentTime"
            />

            <div className="sm:col-span-2">
              <TextField
                label="Location of occurrence"
                required
                value={draft.location}
                onChange={(e) => set('location', e)}
                error={errors.location}
                placeholder="Street address, junction, landmark or transit hub"
                data-field="location"
              />
            </div>
          </div>
        </Card>

        {/* Section 2: Officer */}
        <Card>
          <SectionHeader
            step="02"
            title="Investigating authority"
            description="Officer and station handling the case. Pre-filled from your warrant."
          />

          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">
            <TextField
              label="Investigating officer"
              value={`${officer.rank} ${officer.name}`}
              readOnly
              hint={`Warrant badge ${officer.badgeId}`}
            />

            <TextField
              label="Police station"
              required
              value={draft.policeStation}
              onChange={(e) => set('policeStation', e)}
              error={errors.policeStation}
              data-field="policeStation"
            />
          </div>
        </Card>

        {/* Section 3: Witness */}
        <Card>
          <SectionHeader
            step="03"
            title="Witness record"
            description="The person providing the description. Identifiers are preserved on the case file only."
          />

          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">
            <TextField
              label="Witness name"
              required={draft.witnessRelationship !== 'anonymous'}
              value={draft.witnessName}
              onChange={(e) => set('witnessName', e)}
              error={errors.witnessName}
              placeholder="Full name as given on the statement"
              data-field="witnessName"
            />

            <Select
              label="Relationship to occurrence"
              required
              options={RELATIONSHIP_OPTIONS}
              value={draft.witnessRelationship}
              onChange={(value) => set('witnessRelationship', value as WitnessRelationship)}
              error={errors.witnessRelationship}
              placeholder="Select relationship"
              data-field="witnessRelationship"
            />

            <div className="sm:col-span-2">
              <TextareaField
                rows={3}
                label="Preliminary case notes"
                value={draft.notes}
                onChange={(e) => set('notes', e)}
                error={errors.notes}
                placeholder="Lighting conditions, distance, weapon involvement, multiple subjects, or any factor affecting recall quality..."
                hint="Context recorded here informs the confidence score on the final likeness"
                data-field="notes"
              />
            </div>
          </div>
        </Card>

        {/* ---- Validation summary ---- */}
        <AnimatePresence>
          {submitted && Object.keys(errors).length > 0 && (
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
                  <p className="text-[0.8125rem] font-medium text-alert">
                    Please correct the highlighted fields before proceeding
                  </p>
                  <p className="mt-1 text-[0.8125rem] leading-relaxed text-parchment-mute">
                    Every case filed in the portal requires a valid title, date, time,
                    location, station and witness record.
                  </p>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ---- Actions ---- */}
        <div className="flex flex-col-reverse items-stretch justify-between gap-3 sm:flex-row sm:items-center">
          <Button
            type="button"
            variant="ghost"
            onClick={() => navigate('/dashboard')}
          >
            Cancel
          </Button>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            disabled={isSubmitting}
            iconAfter={ArrowRight}
          >
            {isSubmitting ? 'Registering case...' : 'Register case & proceed to witness intake'}
          </Button>
        </div>
      </form>
    </div>
  )
}

function SectionHeader({
  step,
  title,
  description,
}: {
  step: string
  title: string
  description: string
}) {
  return (
    <div className="flex items-start gap-3.5 border-b border-brass-300/10 pb-5">
      <span
        aria-hidden
        className="font-mono text-[0.75rem] font-medium tracking-wider text-brass-500 uppercase"
      >
        {step}
      </span>
      <div>
        <h2 className="text-[1.0625rem] leading-snug font-medium text-parchment">{title}</h2>
        <p className="mt-1 text-[0.8125rem] leading-relaxed text-parchment-mute">
          {description}
        </p>
      </div>
    </div>
  )
}
