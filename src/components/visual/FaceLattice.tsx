import { useId, useMemo } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { cn } from '@/lib/cn'
import { POINTS, EDGES } from './faceLattice.data'

/* ============================================================================
   FaceLattice

   The landmark topology drawn as an SVG. Pure vector, ~2 KB, no WebGL.

   Used in three places, which is exactly why it exists as its own component:
     - the hero on tablet/mobile and under `prefers-reduced-motion`
     - the placeholder while the WebGL bundle streams in
     - the sign-in screen's identity panel

   `progress` lets a caller drive the draw-in externally (the canvas loader
   ramps it while three.js parses) instead of always self-animating.
   ========================================================================= */

export interface FaceLatticeProps {
  /** Sequentially traces edges, then pops the landmark nodes in. */
  animate?: boolean
  /** Slow vertical sweep across the mesh. Purely decorative. */
  sweep?: boolean
  /**
   * Deterministically displaces the landmarks so each seed renders a
   * recognisably different face. Used for record thumbnails, where a column of
   * identical meshes would be useless. Omit for the canonical mesh.
   */
  seed?: number
  /** Orbit rings and volumetric halo. Off for small thumbnails. */
  chrome?: boolean
  className?: string
}

/**
 * Per-point displacement for a seed.
 *
 * Feature points move more than the silhouette: real faces differ most at the
 * brow, nose and mouth, and letting the outline wander turns the mesh into a
 * blob rather than a different person.
 */
function jitterPoints(seed: number) {
  let state = (seed * 2654435761) >>> 0
  const next = () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 0xffffffff - 0.5
  }

  return POINTS.map((point, index) => {
    // Indices 0-21 are the cranium arc and jaw contour.
    const amplitude = index < 22 ? 1.5 : 3.2
    return {
      ...point,
      x: point.x + next() * amplitude,
      y: point.y + next() * amplitude * 0.8,
    }
  })
}

export function FaceLattice({
  animate = true,
  sweep = true,
  seed,
  chrome = true,
  className,
}: FaceLatticeProps) {
  const prefersReduced = useReducedMotion()
  const uid = useId().replace(/:/g, '')
  const shouldAnimate = animate && !prefersReduced

  const points = useMemo(() => (seed === undefined ? POINTS : jitterPoints(seed)), [seed])

  return (
    <svg
      viewBox="-6 0 112 120"
      fill="none"
      role="img"
      aria-label="Wireframe facial landmark reconstruction"
      className={cn('h-full w-full overflow-visible', className)}
    >
      <defs>
        <radialGradient id={`${uid}-halo`} cx="50%" cy="42%" r="58%">
          <stop offset="0%" stopColor="rgb(192 132 87)" stopOpacity="0.22" />
          <stop offset="58%" stopColor="rgb(125 81 51)" stopOpacity="0.1" />
          <stop offset="100%" stopColor="rgb(125 81 51)" stopOpacity="0" />
        </radialGradient>

        <linearGradient id={`${uid}-edge`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="rgb(230 199 165)" stopOpacity="0.62" />
          <stop offset="55%" stopColor="rgb(192 132 87)" stopOpacity="0.44" />
          <stop offset="100%" stopColor="rgb(160 106 67)" stopOpacity="0.28" />
        </linearGradient>

        <linearGradient id={`${uid}-sweep`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="rgb(230 199 165)" stopOpacity="0" />
          <stop offset="50%" stopColor="rgb(230 199 165)" stopOpacity="0.5" />
          <stop offset="100%" stopColor="rgb(230 199 165)" stopOpacity="0" />
        </linearGradient>

        <filter id={`${uid}-glow`} x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="1.4" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>

        {sweep && !prefersReduced && (
          <clipPath id={`${uid}-clip`}>
            <rect x="-6" y="0" width="112" height="120" />
          </clipPath>
        )}
      </defs>

      {chrome && (
        <>
          {/* Volumetric halo behind the mesh */}
          <ellipse cx="50" cy="56" rx="52" ry="58" fill={`url(#${uid}-halo)`} />

          {/* Orbit rings - a subtle sense of a measured object in space */}
          <g stroke="rgb(192 132 87)" strokeOpacity="0.14" strokeWidth="0.35" fill="none">
            <ellipse cx="50" cy="58" rx="49" ry="15" />
            <ellipse cx="50" cy="58" rx="49" ry="15" transform="rotate(-24 50 58)" />
          </g>
        </>
      )}

      {/* Edges */}
      <g
        stroke={`url(#${uid}-edge)`}
        strokeWidth="0.42"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      >
        {EDGES.map(([from, to], index) => {
          const a = points[from]
          const b = points[to]
          if (!a || !b) return null

          return (
            <motion.line
              key={index}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              initial={shouldAnimate ? { pathLength: 0, opacity: 0 } : false}
              animate={shouldAnimate ? { pathLength: 1, opacity: 1 } : undefined}
              transition={{
                duration: 0.55,
                delay: 0.1 + (index % 24) * 0.028,
                ease: [0.16, 1, 0.3, 1],
              }}
            />
          )
        })}
      </g>

      {/* Landmark nodes */}
      <g filter={`url(#${uid}-glow)`}>
        {points.map((point, index) => (
          <motion.circle
            key={index}
            cx={point.x}
            cy={point.y}
            r={point.anchor ? 1.15 : 0.62}
            fill={point.anchor ? 'rgb(230 199 165)' : 'rgb(192 132 87)'}
            fillOpacity={point.anchor ? 0.95 : 0.6}
            initial={shouldAnimate ? { scale: 0, opacity: 0 } : false}
            animate={shouldAnimate ? { scale: 1, opacity: 1 } : undefined}
            transition={{
              delay: 0.7 + (index % 18) * 0.022,
              type: 'spring',
              stiffness: 420,
              damping: 22,
            }}
            style={{ transformOrigin: `${point.x}px ${point.y}px` }}
          />
        ))}
      </g>

      {/* Scan sweep across the mesh */}
      {sweep && !prefersReduced && (
        <g clipPath={`url(#${uid}-clip)`}>
          <motion.rect
            x="-6"
            width="112"
            height="16"
            fill={`url(#${uid}-sweep)`}
            initial={{ y: -20, opacity: 0 }}
            animate={{ y: [-20, 122], opacity: [0, 1, 1, 0] }}
            transition={{
              duration: 6.5,
              times: [0, 0.12, 0.86, 1],
              repeat: Infinity,
              repeatDelay: 2.4,
              ease: 'linear',
            }}
          />
        </g>
      )}
    </svg>
  )
}
