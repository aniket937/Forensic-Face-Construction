import type { ReactNode } from 'react'
import { motion } from 'framer-motion'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'
import { durations, easeEntrance } from '@/lib/motion'

/* ============================================================================
   EmptyState

   Never a blank panel. Always: a drawn mark, a sentence that explains what
   would be here, and one obvious action. The illustration is generated from
   the passed icon plus a concentric-ring motif so empty states across the
   product share an identity without needing bespoke artwork each time.
   ========================================================================= */

export interface EmptyStateProps {
  icon: LucideIcon
  title: string
  description: ReactNode
  /** The primary action. Pass a `<Button>`. */
  action?: ReactNode
  /** A quieter secondary action rendered beneath the primary. */
  secondaryAction?: ReactNode
  className?: string
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  secondaryAction,
  className,
}: EmptyStateProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: durations.slow, ease: easeEntrance }}
      className={cn(
        'flex flex-col items-center px-6 py-16 text-center sm:py-20',
        className,
      )}
    >
      <EmptyStateMark icon={Icon} />

      <h3 className="mt-8 text-display-sm font-light text-parchment">{title}</h3>

      <p className="mt-3 max-w-sm text-[0.9375rem] leading-relaxed text-parchment-mute">
        {description}
      </p>

      {(action || secondaryAction) && (
        <div className="mt-8 flex flex-col items-center gap-3">
          {action}
          {secondaryAction}
        </div>
      )}
    </motion.div>
  )
}

/**
 * The shared illustration: three breathing rings behind a glass disc.
 * Exported so loading and error panels can reuse the same visual anchor.
 */
export function EmptyStateMark({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <div className="relative grid size-28 place-items-center" aria-hidden>
      {[0, 1, 2].map((ring) => (
        <motion.span
          key={ring}
          className="absolute rounded-full border border-brass-300/12"
          style={{ inset: ring * 14 }}
          animate={{ opacity: [0.25, 0.6, 0.25], scale: [0.98, 1.02, 0.98] }}
          transition={{
            duration: 5,
            repeat: Infinity,
            ease: 'easeInOut',
            delay: ring * 0.5,
          }}
        />
      ))}

      <span
        className={cn(
          'relative grid size-14 place-items-center rounded-full',
          'surface-glass text-brass-500 shadow-soft',
        )}
      >
        <Icon size={22} strokeWidth={1.5} />
      </span>
    </div>
  )
}
