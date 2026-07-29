import { motion, useReducedMotion } from 'framer-motion'
import { cn } from '@/lib/cn'

/* ============================================================================
   ScrollCue

   A minimal "there is more below" marker: a hairline rail with a mote
   travelling down it. Anchored to a real link so keyboard users get the same
   affordance as a scroll gesture.
   ========================================================================= */

export interface ScrollCueProps {
  href: string
  label?: string
  className?: string
}

export function ScrollCue({ href, label = 'Explore the platform', className }: ScrollCueProps) {
  const prefersReduced = useReducedMotion()

  return (
    <a
      href={href}
      aria-label={label}
      className={cn(
        'group/cue flex flex-col items-center gap-3 rounded-xl px-3 py-2',
        'transition-opacity duration-[var(--duration-slow)]',
        'hover:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-3',
        'focus-visible:outline-brass-500',
        className,
      )}
    >
      <span
        className={cn(
          'text-[0.625rem] font-medium tracking-[0.24em] uppercase',
          'text-parchment-faint transition-colors duration-[var(--duration-normal)]',
          'group-hover/cue:text-brass-500',
        )}
      >
        Scroll
      </span>

      <span
        aria-hidden
        className="relative h-12 w-px overflow-hidden bg-linear-to-b from-brass-300/25 to-transparent"
      >
        {!prefersReduced && (
          <motion.span
            className="absolute inset-x-[-1px] h-4 rounded-full bg-linear-to-b from-transparent via-brass-300 to-transparent"
            animate={{ y: [-16, 48], opacity: [0, 1, 1, 0] }}
            transition={{
              duration: 2.4,
              times: [0, 0.2, 0.7, 1],
              repeat: Infinity,
              repeatDelay: 0.5,
              ease: 'easeInOut',
            }}
          />
        )}
      </span>
    </a>
  )
}
