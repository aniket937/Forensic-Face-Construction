import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, Check, PenLine, RotateCcw, ScanFace } from 'lucide-react'
import { cn } from '@/lib/cn'
import { Button } from '@/components/ui/Button'
import { StatusPill } from '@/components/ui/StatusPill'
import { EmptyStateMark } from '@/components/ui/EmptyState'
import { ComposedFaceCard } from '@/components/reconstruction/ComposedFaceCard'
import { GeneratedHead } from '@/components/visual/head/GeneratedHead'
import { STEP_LABEL, applicableSteps } from '@/components/visual/head/assembly'
import type { AssemblyStep } from '@/components/visual/head/assembly'
import type { HeadParameters } from '@/components/visual/head/headParameters'
import { summariseDescription } from '@/features/reconstruction/summary'
import type { ResolvedDescription } from '@/features/reconstruction/traitPrompt'
import type { ReconstructionPhase } from '@/features/reconstruction/useReconstruction'
import { durations, easeEntrance, easeExit } from '@/lib/motion'

/* ============================================================================
   ReconstructionViewport

   The generated head, what is being applied to it, the resulting summary, and
   the two decisions the officer can make.

   Nothing is rendered until a description has been submitted. There is no
   default, sample or placeholder head at any point.
   ========================================================================= */

export interface ReconstructionViewportProps {
  phase: ReconstructionPhase
  description: ResolvedDescription | null
  parameters: HeadParameters | null
  revealed: ReadonlySet<AssemblyStep>
  onRequestCorrections: () => void
  onProceed: () => void
  finalising: boolean
}

export function ReconstructionViewport({
  phase,
  description,
  parameters,
  revealed,
  onRequestCorrections,
  onProceed,
  finalising,
}: ReconstructionViewportProps) {
  const complete = phase === 'complete'
  const steps = parameters ? applicableSteps(parameters) : []
  const currentStep = steps.find((step) => !revealed.has(step))

  return (
    <div className="flex h-full flex-col gap-5">
      <div
        className={cn(
          'surface-glass relative flex-1 overflow-hidden rounded-panel',
          'min-h-[28rem] lg:min-h-[38rem]',
        )}
      >
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_38%,rgb(125_81_51/0.22),transparent_70%)]" />
        <div
          aria-hidden
          className={cn(
            'absolute inset-0 opacity-45',
            '[background-image:linear-gradient(to_right,rgb(230_199_165/0.045)_1px,transparent_1px),linear-gradient(to_bottom,rgb(230_199_165/0.045)_1px,transparent_1px)]',
            '[background-size:32px_32px]',
            '[mask-image:radial-gradient(ellipse_72%_72%_at_50%_50%,black,transparent_88%)]',
          )}
        />

        <svg
          aria-hidden
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 size-full"
        >
          <g stroke="rgb(192 132 87 / 0.3)" strokeWidth="0.2" fill="none">
            <path d="M3 9V3h7" vectorEffect="non-scaling-stroke" />
            <path d="M97 9V3h-7" vectorEffect="non-scaling-stroke" />
            <path d="M3 91v6h7" vectorEffect="non-scaling-stroke" />
            <path d="M97 91v6h-7" vectorEffect="non-scaling-stroke" />
          </g>
        </svg>

        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-4 p-5">
          <div>
            <p className="text-[0.625rem] font-medium tracking-[0.2em] text-brass-500 uppercase">
              Reconstruction viewport
            </p>
            <p className="mt-1 font-mono text-[0.625rem] tracking-[0.1em] text-parchment-faint">
              {parameters ? 'GENERATED MODEL - LIVE' : 'AWAITING DESCRIPTION'}
            </p>
          </div>

          <AnimatePresence>
            {complete && description && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="flex flex-col items-end gap-2"
              >
                <StatusPill tone="verified" icon={Check}>
                  Reconstructed
                </StatusPill>
                <span className="font-mono text-[0.625rem] text-parchment-faint">
                  ID {description.seed.toString(16).toUpperCase().padStart(8, '0')}
                </span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* The model, or nothing at all. */}
        <AnimatePresence mode="wait">
          {parameters ? (
            <motion.div
              key="model"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: durations.slow, ease: easeEntrance }}
              className="absolute inset-0 px-6 pt-16 pb-20"
            >
              <GeneratedHead
                parameters={parameters}
                revealed={revealed}
                spin={finalising ? 0.34 : 0.05}
                interactive={!finalising}
                landmarks={!finalising}
              />
            </motion.div>
          ) : (
            <motion.div
              key="empty"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.24, ease: easeExit } }}
              transition={{ duration: durations.slow, ease: easeEntrance }}
              className="absolute inset-0 grid place-items-center px-8 text-center"
            >
              <div className="flex flex-col items-center">
                <EmptyStateMark icon={ScanFace} />
                <p className="mt-8 text-display-sm font-light text-parchment">
                  No reconstruction available
                </p>
                <p className="mt-3 max-w-sm text-[0.9375rem] leading-relaxed text-parchment-mute">
                  Record the description on the left, then generate. The head is built from
                  those attributes and assembled here feature by feature.
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Assembly readout */}
        <AnimatePresence>
          {phase === 'assembling' && currentStep && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10, transition: { duration: 0.2, ease: easeExit } }}
              transition={{ duration: durations.normal, ease: easeEntrance }}
              className="pointer-events-none absolute inset-x-0 bottom-0 z-10 p-5"
              aria-live="polite"
            >
              <div className="mx-auto flex w-fit items-center gap-3 rounded-full border border-brass-300/14 bg-void/80 px-4 py-2 backdrop-blur-sm">
                <motion.span
                  aria-hidden
                  className="size-1.5 rounded-full bg-brass-400"
                  animate={{ opacity: [0.4, 1, 0.4], scale: [0.85, 1.2, 0.85] }}
                  transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}
                />
                <span className="text-[0.75rem] text-parchment-dim">
                  Applying {STEP_LABEL[currentStep].toLowerCase()}
                </span>
                <span className="font-mono text-[0.6875rem] text-parchment-faint tabular-nums">
                  {revealed.size}/{steps.length}
                </span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Orbit hint, shown once the model is finished and interactive. */}
        <AnimatePresence>
          {complete && !finalising && (
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ delay: 0.6, duration: durations.slow }}
              className="pointer-events-none absolute inset-x-0 bottom-4 z-10 flex items-center justify-center gap-2 text-[0.6875rem] text-parchment-faint"
            >
              <RotateCcw size={12} strokeWidth={1.9} aria-hidden />
              Drag to orbit, scroll to zoom
            </motion.p>
          )}
        </AnimatePresence>

        {/* Finalisation */}
        <AnimatePresence>
          {finalising && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: durations.normal, ease: easeEntrance }}
              className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
            >
              {[0, 1].map((pass) => (
                <motion.div
                  key={pass}
                  className="absolute inset-x-0 h-2/5 bg-[linear-gradient(to_bottom,transparent,rgb(230_199_165/0.16),transparent)]"
                  initial={{ y: '-45%' }}
                  animate={{ y: '150%' }}
                  transition={{ duration: 1.6, ease: easeEntrance, delay: pass * 0.85 }}
                />
              ))}

              <div className="absolute inset-0 bg-void/35" />

              <div className="absolute inset-x-0 bottom-0 p-6">
                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.35, duration: durations.slow, ease: easeEntrance }}
                  className={cn(
                    'mx-auto flex w-fit max-w-full items-center gap-4 rounded-panel',
                    'border border-verified/28 bg-void/88 px-6 py-4 backdrop-blur-sm',
                  )}
                  role="status"
                  aria-live="assertive"
                >
                  <span className="grid size-10 shrink-0 place-items-center text-verified">
                    <Check size={20} strokeWidth={2.4} aria-hidden />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[0.9375rem] font-medium text-parchment">
                      Face reconstruction finalised
                    </p>
                    <p className="mt-0.5 text-[0.8125rem] text-parchment-mute">
                      Attaching to the case file
                    </p>
                  </div>
                </motion.div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Composed-face demo card */}
      {complete && description && (
        <ComposedFaceCard key={description.seed} runKey={description.seed} />
      )}

      {/* ---- Summary and controls ---- */}
      <AnimatePresence mode="wait">
        {complete && description && (
          <motion.div
            key="summary"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8, transition: { duration: 0.2, ease: easeExit } }}
            transition={{ duration: durations.slow, ease: easeEntrance }}
            className="surface-glass rounded-panel p-6"
          >
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="text-[1rem] font-medium tracking-[-0.015em] text-parchment">
                Reconstruction summary
              </h2>
              <span className="text-[0.625rem] tracking-[0.14em] text-parchment-faint uppercase">
                {description.statedFields.length} attributes stated
              </span>
            </div>

            <ul className="mt-5 flex flex-wrap gap-2">
              {summariseDescription(description).map((line, index) => (
                <motion.li
                  key={line}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.06 + index * 0.03, duration: 0.35, ease: easeEntrance }}
                  className={cn(
                    'rounded-xl border border-brass-300/12 bg-parchment/[0.04]',
                    'px-3 py-2 text-[0.8125rem] text-parchment-dim',
                  )}
                >
                  {line}
                </motion.li>
              ))}
            </ul>

            {description.inferredFields.length > 0 && (
              <p className="mt-4 text-[0.75rem] leading-relaxed text-parchment-faint">
                {description.inferredFields.length} further attributes were not stated and were
                filled from anthropometric averages. They shaped the model but are not part of
                the witness account.
              </p>
            )}

            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Button
                variant="secondary"
                size="lg"
                icon={PenLine}
                onClick={onRequestCorrections}
                disabled={finalising}
                fullWidth
                className="sm:flex-1"
              >
                Need corrections
              </Button>

              <Button
                size="lg"
                iconAfter={ArrowRight}
                onClick={onProceed}
                status={finalising ? 'loading' : 'idle'}
                loadingLabel="Finalising"
                disabled={finalising}
                fullWidth
                className="sm:flex-1"
              >
                Proceed
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
