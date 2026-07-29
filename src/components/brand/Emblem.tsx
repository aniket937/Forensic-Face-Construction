import { motion, useReducedMotion } from 'framer-motion'
import { cn } from '@/lib/cn'

/* ============================================================================
   Emblem

   The identity mark: a facial profile reduced to a measurement contour,
   plotted with four landmark nodes, enclosed in an evidence-seal hexagon.

   Drawn rather than imported so it inherits `currentColor`, scales without
   raster artefacts, and can animate its landmarks on the login screen.
   ========================================================================= */

export interface EmblemProps {
  size?: number
  /** Sequentially draws the contour and pops the landmarks in. */
  animated?: boolean
  className?: string
}

const LANDMARKS = [
  { cx: 30, cy: 26, r: 1.9 }, // brow ridge
  { cx: 22.5, cy: 33, r: 2.4 }, // orbital
  { cx: 27, cy: 42, r: 1.9 }, // nasal base
  { cx: 26, cy: 50, r: 2.2 }, // mental protuberance
]

export function Emblem({ size = 32, animated = false, className }: EmblemProps) {
  const prefersReduced = useReducedMotion()
  const shouldAnimate = animated && !prefersReduced

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      role="img"
      aria-label="Forensic Face Reconstruction & Identification System emblem"
      className={cn('overflow-visible', className)}
    >
      {/* Evidence-seal hexagon */}
      <path
        d="M32 3.5 56 17.25v27.5L32 58.5 8 44.75v-27.5L32 3.5Z"
        stroke="currentColor"
        strokeOpacity={0.28}
        strokeWidth={1.25}
        strokeLinejoin="round"
      />
      <path
        d="M32 9.5 50.8 20.3v21.4L32 52.5 13.2 41.7V20.3L32 9.5Z"
        stroke="currentColor"
        strokeOpacity={0.12}
        strokeWidth={1}
        strokeLinejoin="round"
      />

      {/* Facial profile contour, right-facing */}
      <motion.path
        d="M40 18c-6.6-1.4-13 2.2-15.4 8.2-1.1 2.8-1 5 .2 7.4 1 2 1.4 3.2.6 4.2-.7.9-2.2 1.2-2.2 2.3 0 1.1 1.5 1.4 2.4 1.5.4 3.4 1.3 5.6 3.6 7 2.4 1.5 5.4 1.4 8.2.4"
        stroke="currentColor"
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={shouldAnimate ? { pathLength: 0, opacity: 0 } : false}
        animate={shouldAnimate ? { pathLength: 1, opacity: 1 } : undefined}
        transition={{ duration: 1.4, ease: [0.16, 1, 0.3, 1] }}
      />

      {/* Measurement baseline */}
      <path
        d="M20 46.5h24"
        stroke="currentColor"
        strokeOpacity={0.22}
        strokeWidth={1}
        strokeDasharray="2 3"
        strokeLinecap="round"
      />

      {/* Landmark nodes */}
      {LANDMARKS.map((point, index) => (
        <motion.circle
          key={index}
          cx={point.cx}
          cy={point.cy}
          r={point.r}
          fill="currentColor"
          initial={shouldAnimate ? { scale: 0, opacity: 0 } : false}
          animate={shouldAnimate ? { scale: 1, opacity: 1 } : undefined}
          transition={{
            delay: 0.9 + index * 0.11,
            type: 'spring',
            stiffness: 400,
            damping: 20,
          }}
          style={{ transformOrigin: `${point.cx}px ${point.cy}px` }}
        />
      ))}
    </svg>
  )
}

/* -------------------------------------------------------------------------
   Wordmark - emblem plus the locked-up type. Used in the nav and footer.
   ---------------------------------------------------------------------- */

export interface WordmarkProps {
  /** Hides the text lock-up, leaving only the emblem. */
  compact?: boolean
  className?: string
}

export function Wordmark({ compact = false, className }: WordmarkProps) {
  return (
    <span className={cn('flex items-center gap-3', className)}>
      <Emblem size={30} className="shrink-0 text-brass-500" />

      {!compact && (
        <span className="flex flex-col leading-none">
          <span className="text-[0.9375rem] font-semibold tracking-[-0.015em] text-parchment">
            FFRIS
          </span>
          <span className="mt-1 text-[0.5625rem] font-medium tracking-[0.16em] text-parchment-faint uppercase">
            Forensic Reconstruction
          </span>
        </span>
      )}
    </span>
  )
}
