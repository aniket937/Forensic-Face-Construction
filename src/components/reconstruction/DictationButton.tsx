import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Mic, Square } from 'lucide-react'
import { cn } from '@/lib/cn'
import { durations, easeEntrance } from '@/lib/motion'

/* ============================================================================
   DictationButton

   The microphone that sits inside a single attribute field.

   Small by necessity, so the recording state has to be unmistakable at that
   size: the icon becomes a stop square, the tint turns to the alert colour,
   and a ring pulses outward. Colour alone would not be enough.
   ========================================================================= */

export interface DictationButtonProps {
  label: string
  listening: boolean
  disabled?: boolean
  onStart: () => void
  onStop: () => void
  className?: string
}

export function DictationButton({
  label,
  listening,
  disabled = false,
  onStart,
  onStop,
  className,
}: DictationButtonProps) {
  const prefersReduced = useReducedMotion()

  return (
    <button
      type="button"
      onClick={listening ? onStop : onStart}
      disabled={disabled}
      aria-pressed={listening}
      aria-label={listening ? `Stop dictating ${label}` : `Dictate ${label}`}
      className={cn(
        'relative grid size-8 shrink-0 place-items-center rounded-lg',
        'transition-colors duration-[var(--duration-fast)]',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass-500',
        'disabled:cursor-not-allowed disabled:opacity-40',
        listening
          ? 'bg-alert/18 text-alert'
          : 'text-parchment-faint hover:bg-parchment/[0.07] hover:text-brass-500',
        className,
      )}
    >
      {listening && !prefersReduced && (
        <motion.span
          aria-hidden
          className="absolute inset-0 rounded-lg border border-alert/50"
          animate={{ scale: [1, 1.45], opacity: [0.7, 0] }}
          transition={{ duration: 1.4, repeat: Infinity, ease: 'easeOut' }}
        />
      )}

      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={listening ? 'stop' : 'mic'}
          initial={{ opacity: 0, scale: 0.7 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.7 }}
          transition={{ duration: durations.fast, ease: easeEntrance }}
          className="relative grid place-items-center"
        >
          {listening ? (
            <Square size={11} strokeWidth={2} fill="currentColor" aria-hidden />
          ) : (
            <Mic size={15} strokeWidth={1.8} aria-hidden />
          )}
        </motion.span>
      </AnimatePresence>
    </button>
  )
}
