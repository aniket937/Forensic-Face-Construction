import { motion, useReducedMotion, useTransform } from 'framer-motion'
import { cn } from '@/lib/cn'
import { usePointerParallax } from '@/hooks/usePointerParallax'
import { ParticleField } from './ParticleField'

/* ============================================================================
   AmbientBackground

   The living substrate behind every page. Five independently-controllable
   layers, composited back to front:

     1. warm light     - two large drifting radial washes
     2. grid           - a fine measurement lattice, masked to fade at edges
     3. constellation  - sparse "neural" nodes joined by traced lines
     4. particles      - slow dust
     5. scan           - a single soft horizontal sweep

   Pages opt into layers rather than getting a fixed backdrop, so the landing
   hero can run the full effect while quieter screens keep only the light.
   ========================================================================= */

export interface AmbientBackgroundProps {
  grid?: boolean
  particles?: boolean
  constellation?: boolean
  scan?: boolean
  /** Global intensity multiplier, 0-1. Lower it behind dense content. */
  intensity?: number
  /** Fixed to the viewport (hero) vs absolute within a section. */
  fixed?: boolean
  className?: string
}

export function AmbientBackground({
  grid = true,
  particles = true,
  constellation = false,
  scan = false,
  intensity = 1,
  fixed = false,
  className,
}: AmbientBackgroundProps) {
  const prefersReduced = useReducedMotion()
  const pointer = usePointerParallax()

  // Each layer moves a different amount - the depth cue is the offset ratio,
  // not the absolute distance, so the effect stays subtle at any viewport.
  const gridX = useTransform(pointer.x, [-1, 1], [14, -14])
  const gridY = useTransform(pointer.y, [-1, 1], [10, -10])
  const dustX = useTransform(pointer.x, [-1, 1], [-26, 26])
  const dustY = useTransform(pointer.y, [-1, 1], [-18, 18])
  const lightX = useTransform(pointer.x, [-1, 1], [-40, 40])
  const lightY = useTransform(pointer.y, [-1, 1], [-28, 28])

  return (
    <div
      aria-hidden
      className={cn(
        'pointer-events-none overflow-hidden',
        fixed ? 'fixed inset-0' : 'absolute inset-0',
        className,
      )}
      style={{ opacity: intensity }}
    >
      {/* ---- 1. Base gradient + warm light ---- */}
      <div className="absolute inset-0 bg-linear-to-b from-void via-base to-void" />

      <motion.div
        className="absolute inset-0"
        style={prefersReduced ? undefined : { x: lightX, y: lightY }}
      >
        <div
          className={cn(
            'absolute -top-[22%] left-1/2 h-[62vh] w-[86vw] -translate-x-1/2 rounded-full',
            'bg-[radial-gradient(ellipse_at_center,rgb(125_81_51/0.42),transparent_68%)]',
            'blur-[70px]',
            !prefersReduced && 'animate-drift',
          )}
        />
        <div
          className={cn(
            'absolute -bottom-[26%] left-[14%] h-[52vh] w-[58vw] rounded-full',
            'bg-[radial-gradient(ellipse_at_center,rgb(192_132_87/0.16),transparent_70%)]',
            'blur-[86px]',
            !prefersReduced && 'animate-drift [animation-delay:-13s]',
          )}
        />
        <div
          className={cn(
            'absolute top-[28%] right-[6%] h-[40vh] w-[40vw] rounded-full',
            'bg-[radial-gradient(ellipse_at_center,rgb(160_106_67/0.2),transparent_72%)]',
            'blur-[76px]',
            !prefersReduced && 'animate-drift [animation-delay:-7s]',
          )}
        />
      </motion.div>

      {/* ---- 2. Measurement grid ---- */}
      {grid && (
        <motion.div
          className="absolute inset-[-6%]"
          style={prefersReduced ? undefined : { x: gridX, y: gridY }}
        >
          <div
            className={cn(
              'absolute inset-0 opacity-[0.5]',
              '[background-image:linear-gradient(to_right,rgb(230_199_165/0.055)_1px,transparent_1px),linear-gradient(to_bottom,rgb(230_199_165/0.055)_1px,transparent_1px)]',
              '[background-size:74px_74px]',
              '[mask-image:radial-gradient(ellipse_70%_58%_at_50%_42%,black,transparent_82%)]',
            )}
          />
          {/* A denser sub-grid gives the lattice a drafting-table feel. */}
          <div
            className={cn(
              'absolute inset-0 opacity-[0.35]',
              '[background-image:linear-gradient(to_right,rgb(230_199_165/0.03)_1px,transparent_1px),linear-gradient(to_bottom,rgb(230_199_165/0.03)_1px,transparent_1px)]',
              '[background-size:18.5px_18.5px]',
              '[mask-image:radial-gradient(ellipse_50%_40%_at_50%_45%,black,transparent_75%)]',
            )}
          />
        </motion.div>
      )}

      {/* ---- 3. Constellation ---- */}
      {constellation && <Constellation />}

      {/* ---- 4. Particles ---- */}
      {particles && (
        <motion.div
          className="absolute inset-0"
          style={prefersReduced ? undefined : { x: dustX, y: dustY }}
        >
          <ParticleField count={36} />
        </motion.div>
      )}

      {/* ---- 5. Scan sweep ---- */}
      {scan && !prefersReduced && (
        <div className="absolute inset-0 overflow-hidden">
          <div
            className={cn(
              'absolute inset-x-0 h-[28vh] animate-scan',
              'bg-[linear-gradient(to_bottom,transparent,rgb(192_132_87/0.045),transparent)]',
            )}
          />
        </div>
      )}

      {/* ---- Vignette + grain: unify everything above into one surface ---- */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_78%_66%_at_50%_40%,transparent_38%,rgb(8_13_26/0.66)_100%)]" />
      <div className="grain absolute inset-0" />
    </div>
  )
}

/* -------------------------------------------------------------------------
   Constellation

   Sparse nodes with lines traced between them - a restrained nod to
   landmark topology. Coordinates are authored by hand rather than randomised
   so the shape reads as a face-adjacent mesh instead of noise.
   ---------------------------------------------------------------------- */

const NODES = [
  [14, 22],
  [27, 15],
  [38, 30],
  [22, 41],
  [9, 52],
  [31, 58],
  [62, 18],
  [74, 28],
  [86, 20],
  [69, 44],
  [82, 55],
  [91, 38],
] as const

const EDGES = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 0],
  [3, 4],
  [4, 5],
  [5, 2],
  [6, 7],
  [7, 8],
  [7, 9],
  [9, 10],
  [8, 11],
  [11, 9],
] as const

function Constellation() {
  const prefersReduced = useReducedMotion()

  return (
    <svg
      className="absolute inset-0 size-full opacity-[0.55]"
      viewBox="0 0 100 70"
      preserveAspectRatio="xMidYMid slice"
      fill="none"
    >
      <g stroke="rgb(192 132 87 / 0.2)" strokeWidth={0.12}>
        {EDGES.map(([from, to], index) => (
          <line
            key={index}
            x1={NODES[from][0]}
            y1={NODES[from][1]}
            x2={NODES[to][0]}
            y2={NODES[to][1]}
          />
        ))}
      </g>

      {NODES.map(([x, y], index) => (
        <circle
          key={index}
          cx={x}
          cy={y}
          r={0.28}
          fill="rgb(192 132 87 / 0.55)"
          className={prefersReduced ? undefined : 'animate-breathe'}
          style={{ animationDelay: `${(index % 6) * 0.9}s` }}
        />
      ))}
    </svg>
  )
}
