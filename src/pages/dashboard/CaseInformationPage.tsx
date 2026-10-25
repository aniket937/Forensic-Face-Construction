import { useCallback, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowRight,
  ChevronRight,
  FileText,
  Fingerprint,
  MapPin,
  ShieldCheck,
  TriangleAlert,
  X,
} from 'lucide-react'
import { cn } from '@/lib/cn'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Field, TextInput, Textarea } from '@/components/ui/Field'
import { Select } from '@/components/ui/Select'
import type { SelectOption } from '@/components/ui/Select'
import { StatusPill } from '@/components/ui/StatusPill'
import { Reveal } from '@/components/ui/Reveal'
import { OfficerAvatar } from '@/components/dashboard/OfficerAvatar'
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

export default function CaseInformationPage() {
  const navigate = useNavigate()
  const { officer } = useAuth()
  const { registerCase, nextCaseId, activeCase } = useCaseSession()

  /* Held for the life of the page so the identifier the officer sees at the
     top is the one the case is actually registered under. */
  const [caseId] = useState(nextCaseId)

  const [draft, setDraft] = useState<CaseDraft>(() => ({
    firNumber: '',
    title: '',
    crimeType: '' as CrimeType,
    incidentDate: '',
    incidentTime: '',
    location: '',
    policeStation: officer?.station ?? '',
    witnessName: '',
    witnessRelationship: '' as WitnessRelationship,
    notes: '',
  }))

  const [errors, setErrors] = useState<CaseFieldErrors>({})
  const [submitted, setSubmitted] = useState(false)
  const [lastCase, setLastCase] = useState<Partial<CaseDraft> | null>(() => {
    try {
      const saved = localStorage.getItem('lastCaseInfo')
      return saved ? JSON.parse(saved) : null
    } catch {
      return null
    }
  })

  const set = useCallback(
    <K extends keyof CaseDraft>(key: K, value: CaseDraft[K]) => {
      setDraft((current) => ({ ...current, [key]: value }))
      // Clear a field's error the moment the officer starts correcting it.
      setErrors((current) => (current[key] ? { ...current, [key]: undefined } : current))
    },
    [],
  )

  const errorCount = useMemo(
    () => Object.values(errors).filter(Boolean).length,
    [errors],
  )

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    if (submitted) return

    const nextErrors = validateCase(draft)
    setErrors(nextErrors)

    const firstInvalid = Object.keys(nextErrors)[0]
    if (firstInvalid) {
      // Take the officer straight to the field that needs attention.
      const field = document.querySelector<HTMLElement>(`[data-field="${firstInvalid}"]`)
      field?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      field?.querySelector<HTMLElement>('input, textarea, button')?.focus()
      return
    }

    setSubmitted(true)
    try { localStorage.setItem('lastCaseInfo', JSON.stringify(draft)) } catch {}
    setLastCase(draft)
    registerCase(draft)
    navigate('/dashboard/witness')
  }

  if (!officer) return null

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-7">
      {lastCase && Object.values(lastCase).some(v => v) && (
        <button
          type="button"
          onClick={() => { setDraft({...EMPTY_DRAFT, ...lastCase} as CaseDraft); setErrors({}); }}
          className="w-fit text-xs text-brass-400 hover:text-brass-300 -mb-2"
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
                  Case information
                </motion.span>
              </span>
            </h1>

            <motion.p
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: durations.slow, ease: easeEntrance, delay: 0.24 }}
              className="measure mt-3 text-[0.9375rem] leading-relaxed text-parchment-mute"
            >
              Register the investigation before capturing the account. Everything
              reconstructed in this session is filed against the case you open here.
            </motion.p>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: durations.slow, ease: easeEntrance, delay: 0.3 }}
          >
            <StatusPill tone="brass" icon={Fingerprint}>
              Step 1 of 2
            </StatusPill>
          </motion.div>
        </div>
      </header>

      {/* ---- An investigation is already open ---- */}
      <AnimatePresence>
        {activeCase && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0, transition: { duration: 0.2, ease: easeExit } }}
            transition={{ duration: durations.normal, ease: easeEntrance }}
            className="overflow-hidden"
          >
            <div
              className={cn(
                'flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border border-caution/28',
                'bg-caution/[0.07] px-4 py-3.5',
              )}
            >
              <span
                aria-hidden
                className="grid size-5 shrink-0 place-items-center rounded-full bg-caution/15 text-caution"
              >
                <TriangleAlert size={12} strokeWidth={2.3} />
              </span>

              <p className="min-w-0 flex-1 text-[0.8125rem] leading-relaxed text-parchment-mute">
                <span className="font-medium text-caution">{activeCase.title}</span> is
                already open. Registering a new case replaces it as the active
                investigation.
              </p>

              <Button size="sm" variant="secondary" to="/dashboard/witness">
                Continue that case
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-6">
        {/* ================= Section 1: the incident ================= */}
        <Reveal distance={16}>
          <Card tone="glass" padding="none" className="p-6 sm:p-8">
            <SectionHeader
              icon={FileText}
              title="The incident"
              detail="What happened, when, and where."
            />

            <div className="mt-7 grid gap-5 sm:grid-cols-2">
              <Field label="Case ID" hint="Issued by the portal when the case is registered.">
                {({ id }) => (
                  <TextInput
                    id={id}
                    value={caseId}
                    readOnly
                    mono
                    aria-label="Case identifier, generated automatically"
                  />
                )}
              </Field>

              <Field label="FIR number" optional>
                {({ id, describedBy }) => (
                  <TextInput
                    id={id}
                    aria-describedby={describedBy}
                    value={draft.firNumber}
                    onChange={(event) => set('firNumber', event.target.value)}
                    placeholder="FIR-2291/26"
                    mono
                    autoComplete="off"
                  />
                )}
              </Field>

              <FieldSlot name="title" wide>
                <Field label="Case title" error={errors.title}>
                  {({ id, describedBy, invalid }) => (
                    <TextInput
                      id={id}
                      aria-describedby={describedBy}
                      invalid={invalid}
                      value={draft.title}
                      onChange={(event) => set('title', event.target.value)}
                      placeholder="Armed robbery at Sector 14 market"
                      autoComplete="off"
                    />
                  )}
                </Field>
              </FieldSlot>

              <FieldSlot name="crimeType">
                <Field label="Crime type" error={errors.crimeType}>
                  {({ id, describedBy, invalid }) => (
                    <Select
                      id={id}
                      aria-describedby={describedBy}
                      invalid={invalid}
                      value={draft.crimeType}
                      onChange={(value) => set('crimeType', value)}
                      options={CRIME_TYPE_OPTIONS}
                      placeholder="Select classification"
                    />
                  )}
                </Field>
              </FieldSlot>

              <FieldSlot name="location">
                <Field label="Incident location" error={errors.location}>
                  {({ id, describedBy, invalid }) => (
                    <TextInput
                      id={id}
                      aria-describedby={describedBy}
                      invalid={invalid}
                      value={draft.location}
                      onChange={(event) => set('location', event.target.value)}
                      placeholder="Sector 14 market, near the east gate"
                      autoComplete="off"
                    />
                  )}
                </Field>
              </FieldSlot>

              <FieldSlot name="incidentDate">
                <Field label="Incident date" error={errors.incidentDate}>
                  {({ id, describedBy, invalid }) => (
                    <TextInput
                      id={id}
                      aria-describedby={describedBy}
                      invalid={invalid}
                      type="date"
                      max={todayIso()}
                      value={draft.incidentDate}
                      onChange={(event) => set('incidentDate', event.target.value)}
                    />
                  )}
                </Field>
              </FieldSlot>

              <FieldSlot name="incidentTime">
                <Field
                  label="Incident time"
                  error={errors.incidentTime}
                  hint="Approximate is fine. Record what the witness recalls."
                >
                  {({ id, describedBy, invalid }) => (
                    <TextInput
                      id={id}
                      aria-describedby={describedBy}
                      invalid={invalid}
                      type="time"
                      value={draft.incidentTime}
                      onChange={(event) => set('incidentTime', event.target.value)}
                    />
                  )}
                </Field>
              </FieldSlot>
            </div>
          </Card>
        </Reveal>

        {/* ================= Section 2: who is handling it ================= */}
        <Reveal distance={16} delay={0.06}>
          <Card tone="glass" padding="none" className="p-6 sm:p-8">
            <SectionHeader
              icon={ShieldCheck}
              title="Assignment"
              detail="The station and officer accountable for this investigation."
            />

            <div className="mt-7 grid gap-5 sm:grid-cols-2">
              <FieldSlot name="policeStation">
                <Field
                  label="Police station"
                  error={errors.policeStation}
                  hint="Prefilled from your posting. Change it if the case sits elsewhere."
                >
                  {({ id, describedBy, invalid }) => (
                    <TextInput
                      id={id}
                      aria-describedby={describedBy}
                      invalid={invalid}
                      value={draft.policeStation}
                      onChange={(event) => set('policeStation', event.target.value)}
                      placeholder="Central Investigation Bureau"
                      autoComplete="off"
                    />
                  )}
                </Field>
              </FieldSlot>

              {/* Not a field: the officer of record is whoever is signed in, and
                  letting it be typed would break attribution. */}
              <div className="flex flex-col gap-2">
                <span className="px-1 text-[0.6875rem] font-medium tracking-[0.08em] text-parchment-mute uppercase">
                  Investigating officer
                </span>

                <div
                  className={cn(
                    'flex h-12 items-center gap-3 rounded-2xl border border-brass-300/10',
                    'bg-abyss/25 px-3',
                  )}
                >
                  <OfficerAvatar officer={officer} size="sm" />
                  <span className="min-w-0 flex-1 truncate text-[0.875rem] text-parchment-dim">
                    {officer.rank} {officer.name}
                  </span>
                  <span className="shrink-0 font-mono text-[0.6875rem] tracking-[0.06em] text-brass-500">
                    {officer.badgeId}
                  </span>
                </div>

                <p className="px-1 text-[0.75rem] leading-relaxed text-parchment-faint">
                  Taken from your session. Every reconstruction is attributed to you.
                </p>
              </div>
            </div>
          </Card>
        </Reveal>

        {/* ================= Section 3: the witness ================= */}
        <Reveal distance={16} delay={0.12}>
          <Card tone="glass" padding="none" className="p-6 sm:p-8">
            <SectionHeader
              icon={MapPin}
              title="The witness"
              detail="Who gave the account, and how they relate to the incident."
            />

            <div className="mt-7 grid gap-5 sm:grid-cols-2">
              <FieldSlot name="witnessRelationship">
                <Field label="Witness relationship" error={errors.witnessRelationship}>
                  {({ id, describedBy, invalid }) => (
                    <Select
                      id={id}
                      aria-describedby={describedBy}
                      invalid={invalid}
                      value={draft.witnessRelationship}
                      onChange={(value) => set('witnessRelationship', value)}
                      options={RELATIONSHIP_OPTIONS}
                      placeholder="Select relationship"
                    />
                  )}
                </Field>
              </FieldSlot>

              <FieldSlot name="witnessName">
                <Field
                  label="Witness name"
                  error={errors.witnessName}
                  optional={draft.witnessRelationship === 'anonymous'}
                  hint={
                    draft.witnessRelationship === 'anonymous'
                      ? 'Leave blank to keep the account anonymous on the case file.'
                      : undefined
                  }
                >
                  {({ id, describedBy, invalid }) => (
                    <TextInput
                      id={id}
                      aria-describedby={describedBy}
                      invalid={invalid}
                      value={draft.witnessName}
                      onChange={(event) => set('witnessName', event.target.value)}
                      placeholder="Full name as recorded in the statement"
                      autoComplete="off"
                    />
                  )}
                </Field>
              </FieldSlot>

              <Field
                label="Investigation notes"
                optional
                wide
                hint="Context that will not come out of the facial description: conditions, distance, lighting, anything the witness qualified."
              >
                {({ id, describedBy }) => (
                  <Textarea
                    id={id}
                    aria-describedby={describedBy}
                    value={draft.notes}
                    onChange={(event) => set('notes', event.target.value)}
                    rows={6}
                    className="min-h-40"
                    placeholder="The witness observed the subject for roughly ten seconds under street lighting, from about fifteen metres."
                  />
                )}
              </Field>
            </div>
          </Card>
        </Reveal>

        {/* ================= Actions ================= */}
        <Reveal distance={14} delay={0.16}>
          <div
            className={cn(
              'surface-glass flex flex-col gap-4 rounded-panel p-5 sm:p-6',
              'sm:flex-row sm:items-center sm:justify-between',
            )}
          >
            <AnimatePresence mode="wait" initial={false}>
              {errorCount > 0 ? (
                <motion.p
                  key="errors"
                  role="status"
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 4 }}
                  transition={{ duration: durations.fast, ease: easeEntrance }}
                  className="flex items-center gap-2 text-[0.8125rem] text-alert"
                >
                  <TriangleAlert size={14} strokeWidth={2} aria-hidden />
                  {errorCount === 1
                    ? '1 field still needs attention'
                    : `${errorCount} fields still need attention`}
                </motion.p>
              ) : (
                <motion.p
                  key="hint"
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 4 }}
                  transition={{ duration: durations.fast, ease: easeEntrance }}
                  className="text-[0.8125rem] text-parchment-faint"
                >
                  Saving opens the intake for this case. Nothing is transmitted.
                </motion.p>
              )}
            </AnimatePresence>

            <div className="flex flex-col gap-3 sm:flex-row">
              <Button
                type="button"
                variant="secondary"
                size="lg"
                icon={X}
                onClick={() => navigate('/dashboard')}
                fullWidth
                className="sm:w-auto"
              >
                Cancel
              </Button>

              <Button
                type="submit"
                size="lg"
                iconAfter={ArrowRight}
                status={submitted ? 'loading' : 'idle'}
                loadingLabel="Opening intake"
                fullWidth
                className="sm:w-auto"
              >
                Save and continue
              </Button>
            </div>
          </div>
        </Reveal>
      </form>
    </div>
  )
}

/* -------------------------------------------------------------------------
   Section header
   ---------------------------------------------------------------------- */

function SectionHeader({
  icon: Icon,
  title,
  detail,
}: {
  icon: typeof FileText
  title: string
  detail: string
}) {
  return (
    <div className="flex items-start gap-4">
      <span
        aria-hidden
        className={cn(
          'grid size-10 shrink-0 place-items-center rounded-xl',
          'bg-ember-800/40 text-brass-500 ring-1 ring-brass-300/12 ring-inset',
        )}
      >
        <Icon size={17} strokeWidth={1.7} />
      </span>

      <div className="min-w-0">
        <h2 className="text-[1rem] font-medium tracking-[-0.015em] text-parchment">{title}</h2>
        <p className="mt-1 text-[0.8125rem] leading-relaxed text-parchment-faint">{detail}</p>
      </div>
    </div>
  )
}

/**
 * Tags a field so validation can scroll to it and focus its control.
 *
 * A long form that reports "3 fields need attention" and leaves the officer to
 * find them is worse than no summary at all.
 */
function FieldSlot({
  name,
  wide = false,
  children,
}: {
  name: keyof CaseDraft
  wide?: boolean
  children: React.ReactNode
}) {
  return (
    <div data-field={name} className={cn('flex flex-col', wide && 'sm:col-span-2')}>
      {children}
    </div>
  )
}
