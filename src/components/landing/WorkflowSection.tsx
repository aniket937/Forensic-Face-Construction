import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useInView, useReducedMotion } from 'framer-motion'
import { cn } from '@/lib/cn'
import { Container, Section, SectionHeading } from '@/components/ui/Section'
import { Reveal } from '@/components/ui/Reveal'
import { useIsDesktop } from '@/hooks/useMediaQuery'
import { WORKFLOW_STAGES } from '@/content/landing'
import type { WorkflowStage } from '@/content/landing'
import { durations, easeEntrance, easeExit } from '@/lib/motion'

/* ============================================================================
   WorkflowSection

   The reconstruction pipeline, explained as a mechanism rather than prose.

   Desktop renders a horizontal rail with a detail panel; below `lg` the same
   stages become a vertical spine. The two layouts are mutually exclusive at
   the JS level rather than CSS-hidden, so only one set of nodes is ever
   mounted and animating.
   ========================================================================= */

const AUTO_ADVANCE_MS = 5200

export function WorkflowSection() {
  const isDesktop = useIsDesktop()

  return (
    <Section id="platform" spacing="lg" aria-labelledby="workflow-heading">
      <Container width="wide">
        <SectionHeading
          index="01"
          eyebrow="The Platform"
          title={
            <span id="workflow-heading">
              Six stages between a spoken account and a face an investigation can use.
            </span>
          }
          lede="Each stage hands the next a more precise artefact - testimony becomes attributes, attributes become measurements, measurements become a likeness."
          className="max-w-3xl"
        />

        <div className="mt-16 lg:mt-20">
          {isDesktop ? <HorizontalRail /> : <VerticalSpine />}
        </div>
      </Container>
    </Section>
  )
}

/* -------------------------------------------------------------------------
   Desktop - horizontal rail
   ---------------------------------------------------------------------- */

function HorizontalRail() {
  const containerRef = useRef<HTMLDivElement>(null)
  const inView = useInView(containerRef, { once: true, amount: 0.4 })
  const prefersReduced = useReducedMotion()

  const [activeIndex, setActiveIndex] = useState(0)
  const [userDriven, setUserDriven] = useState(false)

  // Cycle through the stages until the visitor takes over, then stay put.
  useEffect(() => {
    if (!inView || userDriven || prefersReduced) return

    const timer = window.setInterval(() => {
      setActiveIndex((index) => (index + 1) % WORKFLOW_STAGES.length)
    }, AUTO_ADVANCE_MS)

    return () => window.clearInterval(timer)
  }, [inView, userDriven, prefersReduced])

  const select = useCallback((index: number) => {
    setUserDriven(true)
    setActiveIndex(index)
  }, [])

  const handleKeyDown = (event: React.KeyboardEvent) => {
    const last = WORKFLOW_STAGES.length - 1
    if (event.key === 'ArrowRight') {
      event.preventDefault()
      select(activeIndex === last ? 0 : activeIndex + 1)
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault()
      select(activeIndex === 0 ? last : activeIndex - 1)
    }
  }

  const active = WORKFLOW_STAGES[activeIndex]
  const progress = activeIndex / (WORKFLOW_STAGES.length - 1)

  return (
    <div ref={containerRef}>
      {/* ---- Rail ---- */}
      <div
        role="tablist"
        aria-label="Reconstruction workflow stages"
        aria-orientation="horizontal"
        onKeyDown={handleKeyDown}
        className="relative"
      >
        {/* Track. Inset to the centre of the first and last node: with six
            equal columns those sit at 8.33% and 91.67% of the width. */}
        <div
          aria-hidden
          className="absolute top-7 h-px bg-brass-300/12"
          style={{ left: '8.33%', right: '8.33%' }}
        />

        {/* Progress fill - follows the active stage. */}
        <motion.div
          aria-hidden
          className="absolute top-7 h-px origin-left bg-linear-to-r from-brass-500/70 to-brass-300/50"
          style={{ left: '8.33%', right: '8.33%' }}
          initial={{ scaleX: 0 }}
          animate={{ scaleX: inView ? Math.max(progress, 0.001) : 0 }}
          transition={{ duration: 0.7, ease: easeEntrance }}
        />

        <ol className="relative grid grid-cols-6">
          {WORKFLOW_STAGES.map((stage, index) => (
            <RailNode
              key={stage.id}
              stage={stage}
              index={index}
              active={index === activeIndex}
              visited={index <= activeIndex}
              inView={inView}
              onSelect={() => select(index)}
            />
          ))}
        </ol>
      </div>

      {/* ---- Detail panel ---- */}
      <div className="relative mt-12 min-h-[9.5rem]">
        <AnimatePresence mode="wait">
          <motion.div
            key={active.id}
            id={`workflow-panel-${active.id}`}
            role="tabpanel"
            aria-labelledby={`workflow-tab-${active.id}`}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8, transition: { duration: 0.2, ease: easeExit } }}
            transition={{ duration: durations.normal, ease: easeEntrance }}
            className="surface-glass grid grid-cols-[auto_1fr] items-start gap-6 rounded-panel p-8"
          >
            <span
              aria-hidden
              className="grid size-12 place-items-center rounded-2xl bg-ember-800/50 text-brass-300 ring-1 ring-brass-300/15 ring-inset"
            >
              <active.icon size={22} strokeWidth={1.5} />
            </span>

            <div>
              <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                <h3 className="text-display-sm font-light text-parchment">
                  {active.title}
                </h3>
                <span className="text-eyebrow font-medium uppercase text-brass-500/80">
                  {active.meta}
                </span>
              </div>

              <p className="measure mt-3 text-[0.9375rem] leading-relaxed text-parchment-mute">
                {active.detail}
              </p>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  )
}

interface RailNodeProps {
  stage: WorkflowStage
  index: number
  active: boolean
  visited: boolean
  inView: boolean
  onSelect: () => void
}

function RailNode({ stage, index, active, visited, inView, onSelect }: RailNodeProps) {
  const Icon = stage.icon

  return (
    <li className="flex flex-col items-center">
      <motion.button
        type="button"
        role="tab"
        id={`workflow-tab-${stage.id}`}
        aria-selected={active}
        aria-controls={`workflow-panel-${stage.id}`}
        tabIndex={active ? 0 : -1}
        onClick={onSelect}
        onFocus={onSelect}
        onMouseEnter={onSelect}
        initial={{ opacity: 0, y: 18 }}
        animate={inView ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 }}
        transition={{
          duration: durations.slow,
          ease: easeEntrance,
          delay: 0.12 + index * 0.1,
        }}
        className={cn(
          'group/node flex w-full flex-col items-center gap-4 rounded-2xl px-2 pt-0 pb-3',
          'transition-colors duration-[var(--duration-normal)]',
          'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brass-500',
        )}
      >
        {/* Node */}
        <span
          aria-hidden
          className={cn(
            'relative grid size-14 shrink-0 place-items-center rounded-full',
            'transition-all duration-[var(--duration-slow)] ease-standard',
            visited
              ? 'border border-brass-500/35 bg-ember-800/60'
              : 'border border-brass-300/12 bg-void/80',
            active && 'scale-110 border-brass-500/70 shadow-glow',
          )}
        >
          {/* Halo on the active node only. */}
          {active && (
            <motion.span
              layoutId="workflow-node-halo"
              className="absolute -inset-2 rounded-full border border-brass-500/25"
              transition={{ type: 'spring', stiffness: 260, damping: 28 }}
            />
          )}

          <Icon
            size={21}
            strokeWidth={1.5}
            className={cn(
              'transition-colors duration-[var(--duration-normal)]',
              active
                ? 'text-brass-300'
                : visited
                  ? 'text-brass-500/80'
                  : 'text-parchment-faint',
            )}
          />
        </span>

        <span className="flex flex-col items-center gap-1.5">
          <span
            className={cn(
              'text-eyebrow font-medium tabular-nums transition-colors duration-[var(--duration-normal)]',
              active ? 'text-brass-500' : 'text-parchment-faint/70',
            )}
          >
            {stage.index}
          </span>

          <span
            className={cn(
              'text-center text-[0.8125rem] leading-tight font-medium',
              'transition-colors duration-[var(--duration-normal)]',
              active
                ? 'text-parchment'
                : 'text-parchment-mute group-hover/node:text-parchment-dim',
            )}
          >
            {stage.title}
          </span>
        </span>
      </motion.button>
    </li>
  )
}

/* -------------------------------------------------------------------------
   Tablet & mobile - vertical spine

   All stages are shown at once. On a small screen, progressive disclosure
   costs more taps than it saves scrolling.
   ---------------------------------------------------------------------- */

function VerticalSpine() {
  return (
    <ol className="relative flex flex-col">
      {WORKFLOW_STAGES.map((stage, index) => {
        const Icon = stage.icon
        const isLast = index === WORKFLOW_STAGES.length - 1

        return (
          <li key={stage.id} className="relative">
            <Reveal distance={20} className="grid grid-cols-[3.5rem_1fr] gap-x-5 sm:gap-x-6">
              {/* Spine column */}
              <div className="relative flex flex-col items-center">
                <span
                  aria-hidden
                  className="grid size-14 shrink-0 place-items-center rounded-full border border-brass-500/30 bg-ember-800/45"
                >
                  <Icon size={21} strokeWidth={1.5} className="text-brass-500" />
                </span>

                {!isLast && (
                  <motion.span
                    aria-hidden
                    initial={{ scaleY: 0 }}
                    whileInView={{ scaleY: 1 }}
                    viewport={{ once: true, amount: 0.5 }}
                    transition={{ duration: 0.7, ease: easeEntrance, delay: 0.15 }}
                    className="w-px flex-1 origin-top bg-linear-to-b from-brass-500/40 to-brass-300/10"
                  />
                )}
              </div>

              {/* Content column */}
              <div className={cn('pt-1', isLast ? 'pb-0' : 'pb-11')}>
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="text-eyebrow font-medium tabular-nums text-brass-500">
                    {stage.index}
                  </span>
                  <h3 className="text-[1.0625rem] font-medium text-parchment">
                    {stage.title}
                  </h3>
                </div>

                <p className="mt-2.5 text-[0.9375rem] leading-relaxed text-parchment-mute">
                  {stage.detail}
                </p>

                <span className="mt-3 inline-block text-[0.6875rem] font-medium tracking-[0.14em] text-brass-500/70 uppercase">
                  {stage.meta}
                </span>
              </div>
            </Reveal>
          </li>
        )
      })}
    </ol>
  )
}
