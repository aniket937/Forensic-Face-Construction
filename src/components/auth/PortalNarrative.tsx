import { motion, useReducedMotion } from 'framer-motion'
import { cn } from '@/lib/cn'
import { Reveal } from '@/components/ui/Reveal'
import { StatusPill } from '@/components/ui/StatusPill'
import { FaceLattice } from '@/components/visual/FaceLattice'
import { PORTAL_STAGES } from '@/content/auth'
import { durations, easeEntrance } from '@/lib/motion'

/* ============================================================================
   PortalNarrative

   The left 55% of the sign-in screen. It is not decoration: it states what the
   officer is signing in to and what happens after they do, so the credential
   form on the right needs no explanatory copy of its own.
   ========================================================================= */

export function PortalNarrative() {
  return (
    <div className="flex w-full max-w-2xl flex-col">
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: durations.slow, ease: easeEntrance, delay: 0.1 }}
      >
        <StatusPill tone="brass" pulse>
          Restricted System
        </StatusPill>
      </motion.div>

      <h1 className="mt-8 text-display-lg font-light text-parchment">
        <span className="block overflow-hidden pb-[0.06em]">
          <motion.span
            className="block"
            initial={{ y: '108%' }}
            animate={{ y: '0%' }}
            transition={{ duration: 1, ease: easeEntrance, delay: 0.2 }}
          >
            Secure Investigation
          </motion.span>
        </span>
        <span className="block overflow-hidden pb-[0.06em]">
          <motion.span
            className="block text-gradient-brass"
            initial={{ y: '108%' }}
            animate={{ y: '0%' }}
            transition={{ duration: 1, ease: easeEntrance, delay: 0.31 }}
          >
            Portal
          </motion.span>
        </span>
      </h1>

      <motion.p
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: durations.slow, ease: easeEntrance, delay: 0.52 }}
        className="measure mt-6 text-lede font-light text-parchment-mute"
      >
        Every reconstruction carries the officer who made it. Sign in to open an
        attributable session and turn a witness account into a face the
        investigation can act on.
      </motion.p>

      <ForensicVisualisation />

      <ol className="mt-12 flex flex-col">
        {PORTAL_STAGES.map((stage, index) => (
          <PortalStageRow
            key={stage.id}
            stage={stage}
            index={index}
            isLast={index === PORTAL_STAGES.length - 1}
          />
        ))}
      </ol>
    </div>
  )
}

/* -------------------------------------------------------------------------
   ForensicVisualisation

   The landmark lattice under a slow measurement sweep, framed by a calibration
   frame. Vector only - the WebGL head belongs to the landing hero, and loading
   890 KB of three.js in front of a login form would be indefensible.
   ---------------------------------------------------------------------- */

function ForensicVisualisation() {
  const prefersReduced = useReducedMotion()

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 1.1, ease: easeEntrance, delay: 0.44 }}
      className={cn(
        'surface-glass relative mt-12 aspect-[16/9] w-full overflow-hidden rounded-panel',
        'max-h-64',
      )}
    >
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_46%,rgb(125_81_51/0.32),transparent_70%)]" />

      <div
        aria-hidden
        className={cn(
          'absolute inset-0 opacity-45',
          '[background-image:linear-gradient(to_right,rgb(230_199_165/0.05)_1px,transparent_1px),linear-gradient(to_bottom,rgb(230_199_165/0.05)_1px,transparent_1px)]',
          '[background-size:24px_24px]',
          '[mask-image:radial-gradient(ellipse_70%_70%_at_50%_50%,black,transparent_86%)]',
        )}
      />

      <div className="absolute inset-0 grid place-items-center py-5">
        <FaceLattice className="h-full max-h-full w-auto" />
      </div>

      {/* Calibration frame - four corner brackets. */}
      <svg
        aria-hidden
        viewBox="0 0 100 56"
        preserveAspectRatio="none"
        className="absolute inset-0 size-full"
      >
        <g stroke="rgb(192 132 87 / 0.35)" strokeWidth="0.25" fill="none">
          <path d="M4 10V4h8" vectorEffect="non-scaling-stroke" />
          <path d="M96 10V4h-8" vectorEffect="non-scaling-stroke" />
          <path d="M4 46v6h8" vectorEffect="non-scaling-stroke" />
          <path d="M96 46v6h-8" vectorEffect="non-scaling-stroke" />
        </g>
      </svg>

      {/* Readout */}
      <div className="absolute top-4 left-4 flex flex-col gap-1">
        <span className="text-[0.5625rem] font-medium tracking-[0.2em] text-brass-500 uppercase">
          Landmark topology
        </span>
        <span className="font-mono text-[0.5625rem] tracking-[0.1em] text-parchment-faint">
          68 POINTS · CALIBRATED
        </span>
      </div>

      {!prefersReduced && (
        <motion.span
          aria-hidden
          className="absolute inset-x-0 h-16 bg-[linear-gradient(to_bottom,transparent,rgb(192_132_87/0.09),transparent)]"
          animate={{ y: ['-20%', '120%'] }}
          transition={{ duration: 5.5, repeat: Infinity, ease: 'linear', repeatDelay: 1.6 }}
        />
      )}

      <div className="grain absolute inset-0" />
    </motion.div>
  )
}

/* -------------------------------------------------------------------------
   PortalStageRow
   ---------------------------------------------------------------------- */

function PortalStageRow({
  stage,
  index,
  isLast,
}: {
  stage: (typeof PORTAL_STAGES)[number]
  index: number
  isLast: boolean
}) {
  const Icon = stage.icon

  return (
    <li className="relative">
      <Reveal
        distance={16}
        delay={0.05 * index}
        as="div"
        className="grid grid-cols-[2.5rem_1fr] gap-x-4"
      >
        <div className="flex flex-col items-center">
          <span
            aria-hidden
            className={cn(
              'grid size-10 shrink-0 place-items-center rounded-xl border',
              stage.planned
                ? 'border-brass-300/12 bg-parchment/[0.03] text-parchment-faint'
                : 'border-brass-500/28 bg-ember-800/40 text-brass-500',
            )}
          >
            <Icon size={17} strokeWidth={1.6} />
          </span>

          {!isLast && (
            <motion.span
              aria-hidden
              initial={{ scaleY: 0 }}
              whileInView={{ scaleY: 1 }}
              viewport={{ once: true, amount: 0.6 }}
              transition={{
                duration: 0.5,
                ease: easeEntrance,
                delay: 0.12 + index * 0.05,
              }}
              className="w-px flex-1 origin-top bg-linear-to-b from-brass-500/35 to-brass-300/8"
            />
          )}
        </div>

        <div className={cn('pt-2', isLast ? 'pb-0' : 'pb-6')}>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <h2 className="text-[0.9375rem] font-medium text-parchment">{stage.title}</h2>
            {stage.planned && <StatusPill tone="neutral">Planned</StatusPill>}
          </div>
          <p className="mt-1 text-[0.8125rem] leading-relaxed text-parchment-mute">
            {stage.detail}
          </p>
        </div>
      </Reveal>
    </li>
  )
}
