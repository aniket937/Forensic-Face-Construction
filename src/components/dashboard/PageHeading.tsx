import type { ReactNode } from 'react'
import { motion } from 'framer-motion'
import { cn } from '@/lib/cn'
import { durations, easeEntrance } from '@/lib/motion'

/* ============================================================================
   PageHeading

   The heading block every portal section below the dashboard shares: eyebrow,
   title, lede and an optional trailing control. Keeping it here is what stops
   four pages drifting into four slightly different headers.
   ========================================================================= */

export interface PageHeadingProps {
  eyebrow: string
  title: string
  lede?: ReactNode
  aside?: ReactNode
  className?: string
}

export function PageHeading({ eyebrow, title, lede, aside, className }: PageHeadingProps) {
  return (
    <header className={cn('flex flex-wrap items-end justify-between gap-6', className)}>
      <div className="min-w-0">
        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: durations.normal, ease: easeEntrance }}
          className="text-[0.6875rem] font-medium tracking-[0.18em] text-brass-500 uppercase"
        >
          {eyebrow}
        </motion.p>

        <h1 className="mt-4 text-display-sm font-light text-parchment">
          <span className="block overflow-hidden pb-[0.06em]">
            <motion.span
              className="block"
              initial={{ y: '106%' }}
              animate={{ y: '0%' }}
              transition={{ duration: 0.8, ease: easeEntrance, delay: 0.06 }}
            >
              {title}
            </motion.span>
          </span>
        </h1>

        {lede && (
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: durations.slow, ease: easeEntrance, delay: 0.28 }}
            className="measure mt-4 text-[0.9375rem] leading-relaxed text-parchment-mute"
          >
            {lede}
          </motion.p>
        )}
      </div>

      {aside && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: durations.slow, ease: easeEntrance, delay: 0.34 }}
          className="shrink-0"
        >
          {aside}
        </motion.div>
      )}
    </header>
  )
}
