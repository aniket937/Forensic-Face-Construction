import { useEffect, useRef } from 'react'
import { animate, motion, useInView, useReducedMotion } from 'framer-motion'
import { cn } from '@/lib/cn'
import { Card } from '@/components/ui/Card'
import { RevealGroup, RevealItem } from '@/components/ui/Reveal'
import { STAT_DESCRIPTORS } from '@/content/dashboard'
import type { StatDescriptor } from '@/content/dashboard'
import { useCaseSession } from '@/session/caseStore'
import type { SessionStats } from '@/session/caseStore'

/* ============================================================================
   StatGrid

   Four figures, all derived from live session state - nothing here is a
   hard-coded number pretending to be data.
   ========================================================================= */

export function StatGrid() {
  const { stats } = useCaseSession()

  return (
    <RevealGroup
      stagger={0.07}
      className="grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-5"
      aria-label="Session statistics"
    >
      {STAT_DESCRIPTORS.map((descriptor) => (
        <RevealItem key={descriptor.id} className="h-full">
          <StatCard
            descriptor={descriptor}
            value={stats[descriptor.id as keyof SessionStats]}
          />
        </RevealItem>
      ))}
    </RevealGroup>
  )
}

function StatCard({ descriptor, value }: { descriptor: StatDescriptor; value: number }) {
  const Icon = descriptor.icon

  return (
    <Card interactive spotlight padding="none" className="flex h-full flex-col p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <p className="text-[0.6875rem] font-medium tracking-[0.1em] text-parchment-faint uppercase">
          {descriptor.label}
        </p>

        <span
          aria-hidden
          className={cn(
            'grid size-9 shrink-0 place-items-center rounded-xl',
            'bg-ember-800/40 text-brass-500 ring-1 ring-brass-300/12 ring-inset',
            'transition-colors duration-[var(--duration-slow)] ease-standard',
            'group-hover/card:bg-ember-700/50 group-hover/card:text-brass-300',
          )}
        >
          <Icon size={17} strokeWidth={1.6} />
        </span>
      </div>

      <p className="mt-5 text-[2.25rem] leading-none font-light tracking-[-0.03em] text-parchment tabular-nums">
        <CountUp value={value} />
      </p>

      <p className="mt-2.5 text-[0.75rem] leading-relaxed text-parchment-mute">
        {descriptor.caption(value)}
      </p>
    </Card>
  )
}

/* -------------------------------------------------------------------------
   CountUp

   Counts to the figure once, when the card first enters the viewport.

   Written straight to the DOM node rather than through React state: a
   sixty-frame animation should not schedule sixty renders. Later changes to
   `value` (a record deleted, a session finalised) snap rather than re-count -
   re-running the whole animation on every edit would read as noise.
   ---------------------------------------------------------------------- */

function CountUp({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  const inView = useInView(ref, { once: true, amount: 0.5 })
  const prefersReduced = useReducedMotion()
  const hasCounted = useRef(false)

  useEffect(() => {
    const node = ref.current
    if (!node) return

    if (prefersReduced || !inView || hasCounted.current) {
      node.textContent = String(value)
      if (inView) hasCounted.current = true
      return
    }

    hasCounted.current = true

    const controls = animate(0, value, {
      duration: Math.min(0.5 + value * 0.08, 1.2),
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (latest) => {
        node.textContent = String(Math.round(latest))
      },
    })

    return () => controls.stop()
  }, [value, inView, prefersReduced])

  return (
    <motion.span ref={ref} aria-label={String(value)}>
      0
    </motion.span>
  )
}
