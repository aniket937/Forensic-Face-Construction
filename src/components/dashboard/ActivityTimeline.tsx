import { motion } from 'framer-motion'
import {
  Check,
  Fingerprint,
  MessageSquareQuote,
  ScanFace,
  ShieldCheck,
  Trash2,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'
import { Card } from '@/components/ui/Card'
import { useCaseSession } from '@/session/caseStore'
import type { ActivityKind } from '@/session/types'
import { formatRelative, formatTime } from '@/lib/format'
import { easeEntrance, viewportOnce } from '@/lib/motion'

/* ============================================================================
   ActivityTimeline

   The duty log for the shift. A vertical spine whose connector draws itself as
   each entry arrives, so the sequence reads as a chain of events rather than a
   list of rows.
   ========================================================================= */

const KIND: Record<ActivityKind, { icon: LucideIcon; tint: string }> = {
  auth: { icon: ShieldCheck, tint: 'text-brass-500 border-brass-500/28 bg-ember-800/40' },
  description: {
    icon: MessageSquareQuote,
    tint: 'text-brass-500 border-brass-500/28 bg-ember-800/40',
  },
  reconstruction: {
    icon: ScanFace,
    tint: 'text-brass-300 border-brass-500/40 bg-ember-700/45',
  },
  revision: { icon: Fingerprint, tint: 'text-caution border-caution/30 bg-caution/10' },
  finalised: { icon: Check, tint: 'text-verified border-verified/32 bg-verified/10' },
  removal: { icon: Trash2, tint: 'text-alert border-alert/30 bg-alert/10' },
}

export interface ActivityTimelineProps {
  /** Cap the entries shown. Omit for the full log. */
  limit?: number
  className?: string
}

export function ActivityTimeline({ limit = 7, className }: ActivityTimelineProps) {
  const { activity } = useCaseSession()
  const entries = limit ? activity.slice(0, limit) : activity

  return (
    <Card tone="glass" padding="none" className={cn('p-6 sm:p-7', className)}>
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-[1rem] font-medium tracking-[-0.015em] text-parchment">
          Activity
        </h2>
        <span className="text-[0.6875rem] tracking-[0.1em] text-parchment-faint uppercase">
          This session
        </span>
      </div>

      {entries.length === 0 ? (
        <p className="mt-8 text-center text-[0.875rem] text-parchment-faint">
          The duty log is empty. Actions you take will be recorded here.
        </p>
      ) : (
        <ol className="mt-6 flex flex-col">
          {entries.map((event, index) => {
            const { icon: Icon, tint } = KIND[event.kind]
            const isLast = index === entries.length - 1

            return (
              <li key={event.id} className="relative">
                <motion.div
                  initial={{ opacity: 0, x: -8 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={viewportOnce}
                  transition={{
                    duration: 0.45,
                    ease: easeEntrance,
                    delay: Math.min(index * 0.07, 0.5),
                  }}
                  className="grid grid-cols-[2rem_1fr] gap-x-4"
                >
                  <div className="flex flex-col items-center">
                    <span
                      aria-hidden
                      className={cn(
                        'grid size-8 shrink-0 place-items-center rounded-lg border',
                        tint,
                      )}
                    >
                      <Icon size={14} strokeWidth={1.8} />
                    </span>

                    {!isLast && (
                      <motion.span
                        aria-hidden
                        initial={{ scaleY: 0 }}
                        whileInView={{ scaleY: 1 }}
                        viewport={viewportOnce}
                        transition={{
                          duration: 0.4,
                          ease: easeEntrance,
                          delay: Math.min(index * 0.07, 0.5) + 0.1,
                        }}
                        className="w-px flex-1 origin-top bg-linear-to-b from-brass-500/28 to-brass-300/6"
                      />
                    )}
                  </div>

                  <div className={cn('min-w-0 pt-1', isLast ? 'pb-0' : 'pb-6')}>
                    <p className="text-[0.875rem] leading-snug text-parchment">
                      {event.title}
                    </p>

                    {event.detail && (
                      <p className="mt-1 truncate text-[0.75rem] text-parchment-mute">
                        {event.detail}
                      </p>
                    )}

                    <p className="mt-1.5 text-[0.6875rem] text-parchment-faint">
                      <time dateTime={new Date(event.at).toISOString()}>
                        {formatTime(event.at)}
                      </time>
                      {' · '}
                      {formatRelative(event.at)}
                    </p>
                  </div>
                </motion.div>
              </li>
            )
          })}
        </ol>
      )}
    </Card>
  )
}
