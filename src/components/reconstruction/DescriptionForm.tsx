import { useCallback, useMemo } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Eraser, Mic, MicOff, ScanFace, Sparkles } from 'lucide-react'
import { cn } from '@/lib/cn'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Field, TextInput, Textarea } from '@/components/ui/Field'
import { Select } from '@/components/ui/Select'
import { Reveal } from '@/components/ui/Reveal'
import { DictationButton } from './DictationButton'
import { useDictation } from '@/hooks/useDictation'
import {
  TRAIT_COUNT,
  TRAIT_GROUPS,
  filledCount,
  traitsForGroup,
} from '@/features/reconstruction/traits'
import type { TraitDefinition, TraitId, TraitValues } from '@/features/reconstruction/traits'
import { durations, easeEntrance, easeExit } from '@/lib/motion'

/* ============================================================================
   DescriptionForm

   The structured facial description. Forty labelled attributes, grouped by
   region, replacing free-text entry entirely.

   Voice is supported per attribute rather than as a paragraph: the officer
   taps the microphone on the field they are recording and speaks the value.
   Speech and typing write to the same field, so a dictated value can be
   corrected by hand, which is what officers do in practice because
   recognition mishears proper nouns.

   Every field is optional. A description that leaves gaps still produces a
   complete head, because unstated attributes resolve to context-aware
   anthropometric averages rather than to nothing.
   ========================================================================= */

export interface DescriptionFormProps {
  values: TraitValues
  onChange: (id: TraitId, value: string) => void
  onLoadExample: () => void
  onClear: () => void
  onGenerate: () => void
  busy: boolean
  hasResult: boolean
  errors: Partial<Record<TraitId, string>>
}

export function DescriptionForm({
  values,
  onChange,
  onLoadExample,
  onClear,
  onGenerate,
  busy,
  hasResult,
  errors,
}: DescriptionFormProps) {
  const supplied = useMemo(() => filledCount(values), [values])
  const ready = supplied > 0

  const handleDictated = useCallback(
    (field: string, value: string) => onChange(field as TraitId, value),
    [onChange],
  )

  const dictation = useDictation({ onResult: handleDictated })

  return (
    <div className="flex flex-col gap-5">
      {/* ---- Summary bar ---- */}
      <Card tone="glass" padding="none" className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-[1rem] font-medium tracking-[-0.015em] text-parchment">
              Structured description
            </h2>
            <p className="mt-1 text-[0.8125rem] text-parchment-mute">
              {supplied} of {TRAIT_COUNT} attributes recorded. Every field is optional.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="ghost" icon={Sparkles} onClick={onLoadExample} disabled={busy}>
              Load example
            </Button>
            <Button
              size="sm"
              variant="ghost"
              icon={Eraser}
              onClick={onClear}
              disabled={busy || supplied === 0}
              className="text-parchment-faint hover:bg-alert/10 hover:text-alert"
            >
              Clear
            </Button>
          </div>
        </div>

        {/* Completeness. Real progress against the attribute set. */}
        <div className="mt-4 h-1 overflow-hidden rounded-full bg-abyss/70">
          <motion.div
            className="h-full rounded-full bg-linear-to-r from-ember-600 to-brass-400"
            initial={{ width: 0 }}
            animate={{ width: `${(supplied / TRAIT_COUNT) * 100}%` }}
            transition={{ duration: 0.5, ease: easeEntrance }}
          />
        </div>

        {/* ---- Voice status ---- */}
        <div className="mt-4 flex items-start gap-2.5 border-t border-brass-300/8 pt-4">
          {dictation.supported ? (
            <>
              <Mic
                size={13}
                strokeWidth={1.9}
                aria-hidden
                className={cn(
                  'mt-0.5 shrink-0',
                  dictation.activeField ? 'text-alert' : 'text-brass-500',
                )}
              />
              <p className="text-[0.75rem] leading-relaxed text-parchment-faint">
                {dictation.activeField ? (
                  <span className="text-parchment-mute">
                    Listening. Speak the value, then tap the square to stop.
                  </span>
                ) : (
                  'Voice capture is available. Tap the microphone on any field to dictate it.'
                )}
              </p>
            </>
          ) : (
            <>
              <MicOff size={13} strokeWidth={1.9} aria-hidden className="mt-0.5 shrink-0 text-caution" />
              <p className="text-[0.75rem] leading-relaxed text-parchment-faint">
                Voice capture needs Chrome, Edge or Safari. Every attribute can be typed
                instead, and the reconstruction is identical either way.
              </p>
            </>
          )}
        </div>

        <AnimatePresence>
          {dictation.error && (
            <motion.p
              role="alert"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0, transition: { duration: 0.18, ease: easeExit } }}
              transition={{ duration: durations.normal, ease: easeEntrance }}
              className="overflow-hidden text-[0.75rem] leading-relaxed text-alert"
            >
              <span className="mt-2 block">{dictation.error}</span>
            </motion.p>
          )}
        </AnimatePresence>
      </Card>

      {/* ---- Attribute groups ---- */}
      {TRAIT_GROUPS.map((group, index) => {
        const traits = traitsForGroup(group.id)
        if (traits.length === 0) return null

        return (
          <Reveal key={group.id} distance={14} delay={Math.min(index * 0.03, 0.18)}>
            <Card tone="glass" padding="none" className="p-5 sm:p-6">
              <div className="flex items-baseline justify-between gap-4">
                <h3 className="text-[0.6875rem] font-medium tracking-[0.14em] text-brass-500 uppercase">
                  {group.label}
                </h3>
                <span className="hidden text-[0.75rem] text-parchment-faint sm:block">
                  {group.detail}
                </span>
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                {traits.map((trait) => (
                  <TraitControl
                    key={trait.id}
                    trait={trait}
                    value={values[trait.id]}
                    error={errors[trait.id]}
                    disabled={busy}
                    dictation={dictation}
                    onChange={(value) => onChange(trait.id, value)}
                  />
                ))}
              </div>
            </Card>
          </Reveal>
        )
      })}

      {/* ---- Action ---- */}
      <Reveal distance={12}>
        <Card tone="glass" padding="none" className="p-5 sm:p-6">
          <Button
            size="lg"
            fullWidth
            icon={ScanFace}
            onClick={() => {
              // Never analyse a description while the microphone is still
              // writing into it.
              if (dictation.activeField) dictation.stop()
              onGenerate()
            }}
            disabled={!ready || busy}
            status={busy ? 'loading' : 'idle'}
            loadingLabel="Generating"
          >
            {hasResult ? 'Regenerate face' : 'Generate face'}
          </Button>

          <p className="mt-3 text-center text-[0.75rem] leading-relaxed text-parchment-faint">
            {ready
              ? 'The same description always reproduces the same face. Changing any attribute produces a different one.'
              : 'Record at least one attribute to generate.'}
          </p>
        </Card>
      </Reveal>
    </div>
  )
}

/* -------------------------------------------------------------------------
   One attribute
   ---------------------------------------------------------------------- */

type Dictation = ReturnType<typeof useDictation>

function TraitControl({
  trait,
  value,
  error,
  disabled,
  dictation,
  onChange,
}: {
  trait: TraitDefinition
  value: string
  error?: string
  disabled: boolean
  dictation: Dictation
  onChange: (value: string) => void
}) {
  /* Closed vocabularies are chosen from a listbox, so there is nothing for
     speech to write. Everything else can be dictated. */
  const dictatable = dictation.supported && trait.kind !== 'select'
  const listening = dictation.activeField === trait.id
  const isNotes = trait.kind === 'textarea'

  const microphone = dictatable ? (
    <DictationButton
      label={trait.label}
      listening={listening}
      disabled={disabled}
      onStart={() => dictation.start(trait.id, value, isNotes)}
      onStop={dictation.stop}
    />
  ) : null

  return (
    <div className={cn(trait.wide && 'sm:col-span-2')} data-field={trait.id}>
      <Field
        label={trait.label}
        hint={listening && dictation.interim ? undefined : trait.hint}
        error={error ?? null}
        optional
      >
        {({ id, describedBy, invalid }) => {
          if (trait.kind === 'select') {
            return (
              <Select
                id={id}
                aria-describedby={describedBy}
                invalid={invalid}
                disabled={disabled}
                value={value}
                onChange={onChange}
                options={(trait.options ?? []).map((option) => ({
                  value: option,
                  label: option,
                }))}
                placeholder={trait.placeholder}
              />
            )
          }

          if (isNotes) {
            return (
              <div className="relative">
                <Textarea
                  id={id}
                  aria-describedby={describedBy}
                  invalid={invalid}
                  disabled={disabled}
                  value={value}
                  rows={4}
                  onChange={(event) => onChange(event.target.value)}
                  placeholder={trait.placeholder}
                  className={cn(microphone && 'pr-14')}
                />
                {microphone && <span className="absolute top-3 right-3">{microphone}</span>}
              </div>
            )
          }

          return (
            <div className="relative">
              <TextInput
                id={id}
                aria-describedby={describedBy}
                invalid={invalid}
                disabled={disabled}
                value={value}
                inputMode={trait.kind === 'number' ? 'numeric' : undefined}
                autoComplete="off"
                onChange={(event) => onChange(event.target.value)}
                placeholder={trait.placeholder}
                className={cn(microphone && 'pr-12')}
              />
              {microphone && (
                <span className="absolute top-1/2 right-2 -translate-y-1/2">{microphone}</span>
              )}
            </div>
          )
        }}
      </Field>

      {/* The phrase still being resolved, shown under the field it will land in. */}
      <AnimatePresence>
        {listening && dictation.interim && (
          <motion.p
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: durations.fast, ease: easeEntrance }}
            className="mt-1 px-1 text-[0.75rem] leading-relaxed text-brass-500/80 italic"
            aria-live="polite"
          >
            {dictation.interim}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  )
}
