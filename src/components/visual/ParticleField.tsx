import { useMemo } from 'react'
import { useReducedMotion } from 'framer-motion'
import { cn } from '@/lib/cn'

/* ============================================================================
   ParticleField

   A slow drift of dust motes. Implemented as absolutely-positioned spans
   driven by one shared CSS keyframe rather than a canvas loop or one Framer
   driver per node - the whole field then lives on the compositor and costs
   effectively nothing on the main thread.

   Positions come from a seeded generator so the layout is stable across
   re-renders (React 18 StrictMode double-invokes, and jumping particles
   would be immediately visible).
   ========================================================================= */

/** Deterministic 32-bit PRNG. Same seed, same field, every time. */
function seededRandom(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 0xffffffff
  }
}

interface Particle {
  left: string
  top: string
  size: number
  driftX: string
  driftY: string
  duration: string
  delay: string
  opacityMin: number
  opacityMax: number
}

function buildField(count: number, seed: number): Particle[] {
  const random = seededRandom(seed)

  return Array.from({ length: count }, () => {
    const size = 1 + Math.round(random() * 2)
    return {
      left: `${(random() * 100).toFixed(2)}%`,
      top: `${(random() * 100).toFixed(2)}%`,
      size,
      driftX: `${(random() * 46 - 23).toFixed(1)}px`,
      driftY: `${(-18 - random() * 44).toFixed(1)}px`,
      duration: `${(16 + random() * 20).toFixed(1)}s`,
      delay: `${(-random() * 24).toFixed(1)}s`,
      // Smaller motes sit further "back" and stay dimmer.
      opacityMin: 0.06 + random() * 0.08,
      opacityMax: size === 1 ? 0.24 + random() * 0.16 : 0.4 + random() * 0.3,
    }
  })
}

export interface ParticleFieldProps {
  count?: number
  seed?: number
  className?: string
}

export function ParticleField({ count = 34, seed = 20260727, className }: ParticleFieldProps) {
  const prefersReduced = useReducedMotion()
  const particles = useMemo(() => buildField(count, seed), [count, seed])

  return (
    <div aria-hidden className={cn('pointer-events-none absolute inset-0', className)}>
      {particles.map((particle, index) => (
        <span
          key={index}
          className={cn(
            'absolute rounded-full bg-brass-300',
            !prefersReduced && 'animate-[float-particle_var(--dur)_ease-in-out_infinite]',
          )}
          style={
            {
              left: particle.left,
              top: particle.top,
              width: particle.size,
              height: particle.size,
              opacity: prefersReduced ? particle.opacityMin : undefined,
              '--fx': particle.driftX,
              '--fy': particle.driftY,
              '--dur': particle.duration,
              '--o-min': particle.opacityMin,
              '--o-max': particle.opacityMax,
              animationDelay: particle.delay,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  )
}
