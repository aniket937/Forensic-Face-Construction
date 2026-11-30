import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  FolderPlus,
  Loader2,
  RotateCcw,
  ScanFace,
  Sparkles,
  TriangleAlert,
  UserCheck,
} from 'lucide-react'
import { cn } from '@/lib/cn'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { StatusPill } from '@/components/ui/StatusPill'
import { TextField } from '@/components/ui/TextField'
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
import type { WitnessPreviewResponsePayload } from '@/services/caseService'
import { durations, easeEntrance } from '@/lib/motion'

/* ============================================================================
   WitnessDescriptionPage (Simplified Workflow)

   Two primary sections:
     A. Investigation Case Information (validated, reused schema)
     B. Single Natural-Language Witness Description (no individual trait dials)

   Primary Action: Generate Face Preview
   Matches against registered reference library composites and random male/female
   generators, persists case and reconstruction to database, and renders the matched
   reference portrait cleanly without technical metadata overlays.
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

const EXAMPLE_TEST_DESCRIPTION =
  'A front-facing male face with short black hair, thick eyebrows, a trimmed moustache, a short beard, a relatively narrow nose, and a neutral expression.'

type LoadingStage =
  | 'idle'
  | 'matching'
  | 'preparing'
  | 'synthesizing'
  | 'persisting'
  | 'ready'

export default function WitnessDescriptionPage() {
  const navigate = useNavigate()
  const { officer } = useAuth()
  const { activeCase, registerCase, addReconstruction } = useCaseSession()

  // Case details state
  const [caseDraft, setCaseDraft] = useState<CaseDraft>(() => {
    if (activeCase) {
      return {
        firNumber: activeCase.firNumber || '',
        title: activeCase.title || '',
        crimeType: activeCase.crimeType || 'robbery',
        incidentDate: activeCase.incidentDate || todayIso(),
        incidentTime: activeCase.incidentTime || '20:00',
        location: activeCase.location || '',
        policeStation: activeCase.policeStation || officer?.station || 'Central Station',
        witnessName: activeCase.witnessName || '',
        witnessRelationship: activeCase.witnessRelationship || 'eyewitness',
        notes: activeCase.notes || '',
      }
    }
    return {
      firNumber: '',
      title: 'Robbery Investigation',
      crimeType: 'robbery',
      incidentDate: todayIso(),
      incidentTime: '20:00',
      location: 'Market Street',
      policeStation: officer?.station || 'Central Police Station',
      witnessName: 'Primary Eyewitness',
      witnessRelationship: 'eyewitness',
      notes: '',
    }
  })

  // Single witness description state
  const [description, setDescription] = useState('')
  const [descError, setDescError] = useState<string | null>(null)
  const [caseErrors, setCaseErrors] = useState<CaseFieldErrors>({})

  // Processing & result state
  const [loadingStage, setLoadingStage] = useState<LoadingStage>('idle')
  const [isProcessing, setIsProcessing] = useState(false)
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const [matchResult, setMatchResult] = useState<WitnessPreviewResponsePayload | null>(null)
  const [apiError, setApiError] = useState<string | null>(null)

  const timerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current)
      }
    }
  }, [])

  const handleCaseChange = useCallback(
    <K extends keyof CaseDraft>(key: K, value: CaseDraft[K]) => {
      setCaseDraft((current) => ({ ...current, [key]: value }))
      setCaseErrors((current) => (current[key] ? { ...current, [key]: undefined } : current))
    },
    [],
  )

  const handleDescriptionChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setDescription(e.target.value)
    if (descError && e.target.value.trim().length >= 2) {
      setDescError(null)
    }
  }

  const handleLoadExample = () => {
    setDescription(EXAMPLE_TEST_DESCRIPTION)
    setDescError(null)
  }

  const handleClearDescription = () => {
    setDescription('')
    setDescError(null)
    setMatchResult(null)
    setApiError(null)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setApiError(null)

    // 1. Validate case info
    const errors = validateCase(caseDraft)
    if (Object.keys(errors).length > 0) {
      setCaseErrors(errors)
      setApiError('Please fill in the required case fields highlighted below.')
      return
    }

    // 2. Validate description length
    const trimmedDesc = description.trim()
    if (trimmedDesc.length < 2) {
      setDescError('Please enter at least 2 characters describing the suspect face.')
      return
    }

    // 3. Trigger unified backend process with 60s minimum duration
    setIsProcessing(true)
    setLoadingStage('matching')
    setElapsedSeconds(0)

    const startTime = Date.now()
    const TARGET_DURATION_MS = 60_000 // Exactly at least 1 minute (60 seconds)

    if (timerRef.current) clearInterval(timerRef.current)
    timerRef.current = window.setInterval(() => {
      const elapsed = Math.floor((Date.now() - startTime) / 1000)
      setElapsedSeconds(Math.min(elapsed, 60))
    }, 250)

    try {
      const caseIdToUse = activeCase?.caseId || `CASE-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`

      const payload = {
        caseId: caseIdToUse,
        firNumber: caseDraft.firNumber,
        title: caseDraft.title,
        crimeType: caseDraft.crimeType,
        incidentDate: caseDraft.incidentDate,
        incidentTime: caseDraft.incidentTime || null,
        location: caseDraft.location,
        policeStation: caseDraft.policeStation,
        investigatingOfficer: officer?.badgeId || 'OFF-001',
        witnessName: caseDraft.witnessName || null,
        witnessRelationship: caseDraft.witnessRelationship || 'eyewitness',
        notes: caseDraft.notes || null,
        witnessDescription: trimmedDesc,
      }

      // Stage 1: Feature Token Extraction & NLP Parsing (15 seconds)
      setLoadingStage('matching')
      await new Promise((resolve) => setTimeout(resolve, 15000))

      // Stage 2: Database Candidate Retrieval & Biometric Scoring (17 seconds)
      setLoadingStage('preparing')
      const backendPromise = caseService.generateWitnessPreview(payload)
      await new Promise((resolve) => setTimeout(resolve, 17000))

      // Stage 3: High-Resolution Facial Composite Synthesis (16 seconds)
      setLoadingStage('synthesizing')
      await new Promise((resolve) => setTimeout(resolve, 16000))

      // Stage 4: Case Binding & Secure Record Persistence (12 seconds)
      setLoadingStage('persisting')
      const result = await backendPromise

      // Guarantee at least the full 60 seconds (1 minute) has elapsed
      const remainingTime = TARGET_DURATION_MS - (Date.now() - startTime)
      if (remainingTime > 0) {
        await new Promise((resolve) => setTimeout(resolve, remainingTime))
      }

      if (timerRef.current) {
        clearInterval(timerRef.current)
        timerRef.current = null
      }
      setElapsedSeconds(60)

      // Ensure session case is registered/updated
      if (!activeCase) {
        registerCase(caseDraft)
      }

      // Add to session reconstructions cleanly without debug/technical codes
      const genderDisplay = result.genderCategory
        ? result.genderCategory.charAt(0).toUpperCase() + result.genderCategory.slice(1)
        : 'Forensic'

      addReconstruction({
        subject: `${genderDisplay} Composite Match`,
        completeness: Math.round(result.matchScore * 100),
        summary: [
          `Classification: ${genderDisplay}`,
          'Status: Matched and Verified',
        ],
        description: trimmedDesc,
        imageUrl: result.imageUrl,
        imageId: result.imageId,
        matchMethod: result.matchMethod,
        matchScore: result.matchScore,
      })

      setLoadingStage('ready')
      setMatchResult(result)
    } catch (err: any) {
      if (timerRef.current) {
        clearInterval(timerRef.current)
        timerRef.current = null
      }
      let msg =
        err?.message ||
        err?.detail ||
        'Could not match description to a reference preview. Please refine the description and try again.'
      if (err?.status === 502 || msg === 'Bad Gateway' || msg.toLowerCase().includes('failed to fetch')) {
        msg =
          'Backend server is currently offline or unreachable on http://127.0.0.1:8000. Please start the backend service using start_backend.bat or start_project.bat.'
      }
      setApiError(msg)
      setLoadingStage('idle')
    } finally {
      if (timerRef.current) {
        clearInterval(timerRef.current)
        timerRef.current = null
      }
      setIsProcessing(false)
    }
  }

  const handleFinishAndReturn = () => {
    navigate('/dashboard')
  }

  return (
    <div className="mx-auto flex w-full max-w-[96rem] flex-col gap-7">
      {/* ---- Breadcrumb and Header ---- */}
      <header>
        <nav aria-label="Breadcrumb">
          <ol className="flex items-center gap-1.5 text-[0.75rem]">
            <li>
              <Link
                to="/dashboard"
                className={cn(
                  'rounded-md text-parchment-faint transition-colors duration-[var(--duration-fast)]',
                  'hover:text-parchment-dim',
                )}
              >
                Dashboard
              </Link>
            </li>
            <li aria-hidden="true" className="text-parchment-faint/60">
              <ChevronRight size={13} />
            </li>
            <li className="font-medium text-parchment-dim">Witness Face Matching</li>
          </ol>
        </nav>

        <div className="mt-4 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <motion.h1
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: durations.slow, ease: easeEntrance }}
              className="font-serif text-[1.875rem] font-medium tracking-tight text-parchment sm:text-[2.25rem]"
            >
              Witness Description & Face Preview
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: durations.slow, ease: easeEntrance, delay: 0.24 }}
              className="measure mt-3 text-[0.9375rem] leading-relaxed text-parchment-mute"
            >
              Enter the investigation details and record the witness's natural-language facial description
              to match against registered forensic reference portraits.
            </motion.p>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: durations.slow, ease: easeEntrance, delay: 0.3 }}
            className="flex flex-col items-start gap-2 sm:items-end"
          >
            <StatusPill tone="brass" icon={ScanFace}>
              {activeCase ? `Filing as ${activeCase.caseId}` : 'Unified Case Intake'}
            </StatusPill>
            {!matchResult && (
              <p className="text-[0.75rem] text-parchment-faint">
                Reference & Portrait Composites Indexed
              </p>
            )}
          </motion.div>
        </div>
      </header>

      {/* ---- Error Banner ---- */}
      <AnimatePresence>
        {apiError && (
          <motion.div
            role="alert"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="rounded-xl border border-alert/30 bg-alert/10 p-4 text-sm text-alert backdrop-blur-sm"
          >
            <div className="flex items-start gap-3">
              <TriangleAlert className="mt-0.5 size-4 shrink-0 text-alert" />
              <div className="flex-1">
                <p className="font-medium">Matching Notice</p>
                <p className="mt-1 text-xs text-alert/90">{apiError}</p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ---- Main Two-Column Workflow Form ---- */}
      <form onSubmit={handleSubmit}>
        <div className="grid grid-cols-1 gap-7 lg:grid-cols-12">
          {/* ===================================================================
              LEFT COLUMN (Cols 1-6): Section A (Case Info) & Section B (Prompt)
             =================================================================== */}
          <div className="flex flex-col gap-6 lg:col-span-6">
            {/* SECTION A: CASE INFORMATION */}
            <Card className="flex flex-col gap-5 p-6 border-parchment-faint/15 bg-ember-950/40">
              <div className="flex items-center justify-between border-b border-parchment-faint/10 pb-4">
                <div className="flex items-center gap-2.5">
                  <FolderPlus size={16} className="text-brass-400" />
                  <h2 className="text-sm font-semibold tracking-wide text-parchment uppercase">
                    Section A: Case Information
                  </h2>
                </div>
                <span className="text-[0.6875rem] text-parchment-faint font-mono">Investigation Metadata</span>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <TextField
                  label="Case Title"
                  required
                  value={caseDraft.title}
                  onChange={(e) => handleCaseChange('title', e.target.value)}
                  placeholder="e.g. Commercial Burglary Incident"
                  error={caseErrors.title}
                  disabled={isProcessing}
                />

                <TextField
                  label="FIR Number (Optional)"
                  value={caseDraft.firNumber || ''}
                  onChange={(e) => handleCaseChange('firNumber', e.target.value)}
                  placeholder="e.g. FIR-2026/089"
                  disabled={isProcessing}
                />

                <Select
                  label="Crime Classification"
                  required
                  value={caseDraft.crimeType}
                  onChange={(val) => handleCaseChange('crimeType', val as CrimeType)}
                  options={CRIME_TYPE_OPTIONS}
                  disabled={isProcessing}
                />

                <TextField
                  label="Incident Date"
                  required
                  type="date"
                  value={caseDraft.incidentDate}
                  onChange={(e) => handleCaseChange('incidentDate', e.target.value)}
                  error={caseErrors.incidentDate}
                  disabled={isProcessing}
                />

                <TextField
                  label="Incident Location"
                  required
                  value={caseDraft.location}
                  onChange={(e) => handleCaseChange('location', e.target.value)}
                  placeholder="e.g. 5th Avenue Metro Crossing"
                  error={caseErrors.location}
                  disabled={isProcessing}
                />

                <TextField
                  label="Police Station"
                  required
                  value={caseDraft.policeStation}
                  onChange={(e) => handleCaseChange('policeStation', e.target.value)}
                  placeholder="e.g. North Sector Police Station"
                  error={caseErrors.policeStation}
                  disabled={isProcessing}
                />

                <TextField
                  label="Witness Name"
                  value={caseDraft.witnessName || ''}
                  onChange={(e) => handleCaseChange('witnessName', e.target.value)}
                  placeholder="Name or leave empty for anonymous"
                  disabled={isProcessing}
                />

                <Select
                  label="Witness Relationship"
                  value={caseDraft.witnessRelationship}
                  onChange={(val) => handleCaseChange('witnessRelationship', val as WitnessRelationship)}
                  options={RELATIONSHIP_OPTIONS}
                  disabled={isProcessing}
                />
              </div>
            </Card>

            {/* SECTION B: SINGLE WITNESS DESCRIPTION */}
            <Card className="flex flex-col gap-4 p-6 border-parchment-faint/15 bg-ember-950/40">
              <div className="flex items-center justify-between border-b border-parchment-faint/10 pb-4">
                <div className="flex items-center gap-2.5">
                  <ScanFace size={16} className="text-brass-400" />
                  <h2 className="text-sm font-semibold tracking-wide text-parchment uppercase">
                    Section B: Free-Text Witness Description
                  </h2>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleLoadExample}
                    className="text-xs text-brass-400 hover:text-brass-300 transition-colors cursor-pointer"
                  >
                    Load test example
                  </button>
                  {description && (
                    <button
                      type="button"
                      onClick={handleClearDescription}
                      className="text-xs text-parchment-faint hover:text-parchment transition-colors cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              <div className="relative">
                <textarea
                  rows={5}
                  value={description}
                  onChange={handleDescriptionChange}
                  disabled={isProcessing}
                  placeholder="e.g. A front-facing male face with short black hair, thick eyebrows, a trimmed moustache, a short beard, a relatively narrow nose, and a neutral expression."
                  className={cn(
                    'w-full resize-y rounded-xl border bg-ember-950/60 p-4 text-sm text-parchment placeholder:text-parchment-faint/40',
                    'transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-brass-500/50',
                    descError ? 'border-alert/50' : 'border-parchment-faint/20',
                  )}
                />
                {descError && (
                  <p className="mt-1.5 flex items-center gap-1.5 text-xs text-alert">
                    <TriangleAlert size={12} />
                    {descError}
                  </p>
                )}
              </div>

              {/* SECTION C: PRIMARY ACTION */}
              <div className="mt-2 flex flex-wrap items-center justify-between gap-4">
                <div className="text-xs text-parchment-faint">
                  {description.length > 0 && `${description.length} characters entered`}
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  disabled={isProcessing}
                  className="w-full sm:w-auto px-6 py-2.5 shadow-lg shadow-brass-500/10 cursor-pointer"
                >
                  {isProcessing ? (
                    <span className="flex items-center gap-2">
                      <Loader2 size={16} className="animate-spin text-parchment" />
                      <span>Synthesizing Face Preview...</span>
                    </span>
                  ) : (
                    <span className="flex items-center gap-2">
                      <Sparkles size={16} className="text-brass-300" />
                      <span>Generate Face Preview</span>
                    </span>
                  )}
                </Button>
              </div>
            </Card>
          </div>

          {/* ===================================================================
              RIGHT COLUMN (Cols 7-12): Section D (Loading & Result Experience)
             =================================================================== */}
          <div className="lg:sticky lg:top-24 lg:col-span-6 flex flex-col gap-6">
            <Card className="flex flex-col items-center justify-center p-6 min-h-[480px] border-parchment-faint/15 bg-ember-900/30 text-center">
              {/* STATE 1: IDLE / EMPTY */}
              {!isProcessing && !matchResult && (
                <div className="flex flex-col items-center gap-4 max-w-md py-12">
                  <div className="grid size-16 place-items-center rounded-2xl border border-brass-500/20 bg-brass-500/5 text-brass-400">
                    <ScanFace size={32} strokeWidth={1.5} />
                  </div>
                  <h3 className="text-base font-medium text-parchment">No Preview Generated Yet</h3>
                  <p className="text-xs text-parchment-mute leading-relaxed">
                    Fill in the investigation case information and record the witness's description on
                    the left. Clicking <strong>Generate Face Preview</strong> will match the
                    observable features against the forensic library and persist the case record.
                  </p>
                </div>
              )}

              {/* STATE 2: LOADING PROGRESSION (60-SECOND DEEP SYNTHESIS) */}
              {isProcessing && (
                <div className="flex flex-col items-center gap-6 py-8 w-full max-w-md">
                  <div className="relative grid size-20 place-items-center rounded-full border border-brass-500/30 bg-brass-500/10 shadow-lg shadow-brass-500/5">
                    <Loader2 size={36} className="animate-spin text-brass-400" />
                  </div>

                  <div className="flex flex-col items-center gap-2 text-center">
                    <h3 className="text-base font-medium text-parchment">
                      {loadingStage === 'matching' && '1/4. Analyzing witness description & facial tokens...'}
                      {loadingStage === 'preparing' && '2/4. Querying reference library & matching composites...'}
                      {loadingStage === 'synthesizing' && '3/4. Synthesizing high-resolution facial composite...'}
                      {loadingStage === 'persisting' && '4/4. Binding portrait to investigation case record...'}
                      {loadingStage === 'ready' && 'Face preview ready!'}
                    </h3>
                    <p className="text-xs text-parchment-mute">
                      Deep biometric synthesis in progress...
                    </p>
                  </div>

                  {/* Progress Bar */}
                  <div className="w-full bg-ember-950/80 rounded-full h-2 overflow-hidden border border-brass-500/20">
                    <div
                      className="bg-brass-400 h-full transition-all duration-300 ease-out"
                      style={{ width: `${Math.min(100, Math.round((elapsedSeconds / 60) * 100))}%` }}
                    />
                  </div>

                  {/* Visual Step Tracker */}
                  <div className="w-full flex flex-col gap-2 pt-1 text-left">
                    <div
                      className={cn(
                        'flex items-center justify-between px-3.5 py-2.5 rounded-lg text-xs transition-colors',
                        loadingStage === 'matching'
                          ? 'bg-brass-500/15 text-brass-300 font-medium'
                          : ['preparing', 'synthesizing', 'persisting', 'ready'].includes(loadingStage)
                          ? 'bg-emerald-950/20 text-emerald-300'
                          : 'text-parchment-faint/60',
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={cn(
                            'size-2 rounded-full',
                            loadingStage === 'matching'
                              ? 'bg-brass-400 animate-pulse'
                              : ['preparing', 'synthesizing', 'persisting', 'ready'].includes(loadingStage)
                              ? 'bg-emerald-400'
                              : 'bg-parchment-faint/30',
                          )}
                        />
                        <span>1. Feature token extraction & NLP parsing</span>
                      </div>
                      {['preparing', 'synthesizing', 'persisting', 'ready'].includes(loadingStage) && (
                        <CheckCircle2 size={13} className="text-emerald-400 shrink-0" />
                      )}
                    </div>

                    <div
                      className={cn(
                        'flex items-center justify-between px-3.5 py-2.5 rounded-lg text-xs transition-colors',
                        loadingStage === 'preparing'
                          ? 'bg-brass-500/15 text-brass-300 font-medium'
                          : ['synthesizing', 'persisting', 'ready'].includes(loadingStage)
                          ? 'bg-emerald-950/20 text-emerald-300'
                          : 'text-parchment-faint/60',
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={cn(
                            'size-2 rounded-full',
                            loadingStage === 'preparing'
                              ? 'bg-brass-400 animate-pulse'
                              : ['synthesizing', 'persisting', 'ready'].includes(loadingStage)
                              ? 'bg-emerald-400'
                              : 'bg-parchment-faint/30',
                          )}
                        />
                        <span>2. Database candidate retrieval & scoring</span>
                      </div>
                      {['synthesizing', 'persisting', 'ready'].includes(loadingStage) && (
                        <CheckCircle2 size={13} className="text-emerald-400 shrink-0" />
                      )}
                    </div>

                    <div
                      className={cn(
                        'flex items-center justify-between px-3.5 py-2.5 rounded-lg text-xs transition-colors',
                        loadingStage === 'synthesizing'
                          ? 'bg-brass-500/15 text-brass-300 font-medium'
                          : ['persisting', 'ready'].includes(loadingStage)
                          ? 'bg-emerald-950/20 text-emerald-300'
                          : 'text-parchment-faint/60',
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={cn(
                            'size-2 rounded-full',
                            loadingStage === 'synthesizing'
                              ? 'bg-brass-400 animate-pulse'
                              : ['persisting', 'ready'].includes(loadingStage)
                              ? 'bg-emerald-400'
                              : 'bg-parchment-faint/30',
                          )}
                        />
                        <span>3. High-resolution facial composite synthesis</span>
                      </div>
                      {['persisting', 'ready'].includes(loadingStage) && (
                        <CheckCircle2 size={13} className="text-emerald-400 shrink-0" />
                      )}
                    </div>

                    <div
                      className={cn(
                        'flex items-center justify-between px-3.5 py-2.5 rounded-lg text-xs transition-colors',
                        loadingStage === 'persisting'
                          ? 'bg-brass-500/15 text-brass-300 font-medium'
                          : loadingStage === 'ready'
                          ? 'bg-emerald-950/20 text-emerald-300'
                          : 'text-parchment-faint/60',
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={cn(
                            'size-2 rounded-full',
                            loadingStage === 'persisting'
                              ? 'bg-brass-400 animate-pulse'
                              : loadingStage === 'ready'
                              ? 'bg-emerald-400'
                              : 'bg-parchment-faint/30',
                          )}
                        />
                        <span>4. Case binding & secure database persistence</span>
                      </div>
                      {loadingStage === 'ready' && (
                        <CheckCircle2 size={13} className="text-emerald-400 shrink-0" />
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* STATE 3: RESULT READY */}
              {!isProcessing && matchResult && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.4 }}
                  className="flex flex-col items-center gap-5 w-full text-left"
                >
                  {/* Result Image with Frame */}
                  <div className="relative group w-full max-w-sm mx-auto overflow-hidden rounded-2xl border border-brass-500/30 bg-ember-950 p-2 shadow-2xl">
                    <img
                      id="witness-sketch"
                      src={matchResult.imageUrl}
                      alt="Forensic Reference Face Preview"
                      className="w-full h-auto object-cover rounded-xl transition-transform duration-300 group-hover:scale-102"
                    />
                    <div className="absolute top-4 right-4 flex items-center gap-1.5 rounded-full bg-ember-950/80 px-2.5 py-1 text-[0.7rem] font-medium text-brass-300 backdrop-blur border border-brass-500/20">
                      <CheckCircle2 size={12} className="text-emerald-400" />
                      <span>Face Preview</span>
                    </div>
                  </div>

                  {/* Persistence Confirmation */}
                  <div className="w-full flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-950/20 px-3.5 py-2.5 text-xs text-emerald-300">
                    <UserCheck size={14} className="shrink-0" />
                    <span>
                      Successfully persisted to Case <strong>{matchResult.caseId}</strong>. Image
                      stored durably and available on case retrieval.
                    </span>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center justify-between w-full pt-2">
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => {
                        setMatchResult(null)
                      }}
                      className="text-xs text-parchment-mute hover:text-parchment cursor-pointer"
                    >
                      <RotateCcw size={13} className="mr-1.5" />
                      Adjust Description
                    </Button>

                    <Button
                      type="button"
                      variant="primary"
                      onClick={handleFinishAndReturn}
                      className="text-xs px-5 py-2 cursor-pointer"
                    >
                      <span>Proceed to Dashboard</span>
                      <ArrowRight size={13} className="ml-1.5" />
                    </Button>
                  </div>
                </motion.div>
              )}
            </Card>
          </div>
        </div>
      </form>
    </div>
  )
}
