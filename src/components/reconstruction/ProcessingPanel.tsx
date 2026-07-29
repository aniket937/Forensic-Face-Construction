import { AnimatePresence, motion } from 'framer-motion'
import { Check } from 'lucide-react'
import { cn } from '@/lib/cn'
import { Card } from '@/components/ui/Card'
import { PROCESSING_STAGES } from '@/features/reconstruction/useReconstruction'
import { TRAIT_BY_ID } from '@/features/reconstruction/traits'
import type { ResolvedDescription } from '@/features/reconstruction/traitPrompt'
import { durations, easeEntrance, easeExit } from '@/lib/motion'

/* ============================================================================
   ProcessingPanel

   The generation pipeline, made legible.

   Stages resolve one at a time and stay on screen once complete, so the
   officer can see what has already been done rather than watching a single
   label be replaced. Underneath, the attributes actually read out of the
   description appear as chips, marked according to whether the officer stated
   them or the system inferred them. That distinction is the difference between
   a progress bar with captions and a report of what the system understood.
   ========================================================================= */

export interface ProcessingPanelProps {
  stageIndex: number
  description: ResolvedDescription | null
  className?: string
}

/** Chips are capped: forty at once is a wall, not a readout. */
const MAX_CHIPS = 14

export function ProcessingPanel({ stageIndex, description, className }: ProcessingPanelProps) {
  const total = PROCESSING_STAGES.length
  const progress = stageIndex < 0 ? 0 : (stageIndex + 1) / total

  const stated = description?.statedFields ?? []
  const visible = stated.slice(0, MAX_CHIPS)
  const overflow = stated.length - visible.length

  return (
    <Card tone="glass" padding="none" className={cn('p-6 sm:p-7', className)}>
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-[1rem] font-medium tracking-[-0.015em] text-parchment">
          Generating reconstruction
        </h2>
        <span className="font-mono text-[0.75rem] text-brass-500 tabular-nums">
          {Math.round(progress * 100)}%
        </span>
      </div>

      <div
        className="mt-4 h-1 overflow-hidden rounded-full bg-abyss/70"
        role="progressbar"
        aria-valuenow={Math.round(progress * 100)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Generation progress"
      >
        <motion.div
          className="h-full rounded-full bg-linear-to-r from-ember-600 to-brass-400"
          initial={{ width: 0 }}
          animate={{ width: `${progress * 100}%` }}
          transition={{ duration: 0.55, ease: easeEntrance }}
        />
      </div>

      <ol className="mt-6 flex flex-col gap-1">
        {PROCESSING_STAGES.map((stage, index) => {
          const done = stageIndex > index
          const active = stageIndex === index
          const pending = stageIndex < index

          return (
            <li key={stage}>
              <motion.div
                animate={{ opacity: pending ? 0.38 : 1 }}
                transition={{ duration: durations.normal, ease: easeEntrance }}
                className="flex items-center gap-3 py-1.5"
              >
                <span
                  aria-hidden
                  className={cn(
                    'grid size-5 shrink-0 place-items-center rounded-full border',
                    'transition-colors duration-[var(--duration-normal)]',
                    done
                      ? 'border-verified/40 bg-verified/15 text-verified'
                      : active
                        ? 'border-brass-500/60 bg-brass-500/15'
                        : 'border-parchment-faint/25',
                  )}
                >
                  {done ? (
                    <Check size={11} strokeWidth={2.8} />
                  ) : active ? (
                    <motion.span
                      className="size-1.5 rounded-full bg-brass-400"
                      animate={{ scale: [1, 1.55, 1], opacity: [0.55, 1, 0.55] }}
                      transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}
                    />
                  ) : (
                    <span className="size-1.5 rounded-full bg-parchment-faint/40" />
                  )}
                </span>

                <span
                  className={cn(
                    'text-[0.875rem] transition-colors duration-[var(--duration-normal)]',
                    active ? 'text-parchment' : done ? 'text-parchment-mute' : 'text-parchment-faint',
                  )}
                >
                  {stage}
                </span>
              </motion.div>
            </li>
          )
        })}
      </ol>

      <AnimatePresence>
        {description && visible.length > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0, transition: { duration: 0.2, ease: easeExit } }}
            transition={{ duration: durations.normal, ease: easeEntrance }}
            className="overflow-hidden"
          >
            <div className="hairline my-6" />

            <p className="text-[0.625rem] font-medium tracking-[0.16em] text-parchment-faint uppercase">
              Attributes applied
            </p>

            <ul className="mt-4 flex flex-wrap gap-2">
              {visible.map((id, index) => (
                <motion.li
                  key={id}
                  initial={{ opacity: 0, y: 10, scale: 0.94 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ delay: index * 0.05, type: 'spring', stiffness: 340, damping: 24 }}
                  className={cn(
                    'inline-flex items-center gap-2 rounded-full border border-brass-500/28',
                    'bg-brass-500/[0.09] py-1.5 pr-3.5 pl-3 text-[0.75rem] text-brass-300',
                  )}
                >
                  <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-brass-500" />
                  <span className="font-medium">{TRAIT_BY_ID[id].label}</span>
                  <span className="max-w-32 truncate text-brass-300/60">
                    {description.resolved[id]}
                  </span>
                </motion.li>
              ))}

              {overflow > 0 && (
                <li className="inline-flex items-center rounded-full border border-brass-300/12 bg-parchment/[0.04] px-3 py-1.5 text-[0.75rem] text-parchment-faint">
                  and {overflow} more
                </li>
              )}
            </ul>

            {description.inferredFields.length > 0 && (
              <p className="mt-4 text-[0.75rem] leading-relaxed text-parchment-faint">
                {description.inferredFields.length} unstated attributes were resolved from
                anthropometric averages so the head generates complete.
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  )
}
