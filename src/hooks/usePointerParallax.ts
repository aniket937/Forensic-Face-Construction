import { useEffect } from 'react'
import { useMotionValue, useSpring, useReducedMotion } from 'framer-motion'
import type { MotionValue } from 'framer-motion'

interface PointerParallax {
  /** Pointer offset from viewport centre, normalised to -1 … 1. */
  x: MotionValue<number>
  y: MotionValue<number>
}

/**
 * Tracks the pointer as a spring-smoothed, normalised offset from the centre
 * of the viewport.
 *
 * Consumers map these into whatever unit they need (`px` for layered
 * backgrounds, `radians` for the 3D camera) so the same signal drives every
 * parallax layer in lockstep.
 *
 * Returns motionless values when the user prefers reduced motion, or on
 * coarse-pointer devices where there is no hover to track.
 */
export function usePointerParallax(): PointerParallax {
  const prefersReduced = useReducedMotion()

  const rawX = useMotionValue(0)
  const rawY = useMotionValue(0)

  const x = useSpring(rawX, { stiffness: 60, damping: 20, mass: 0.6 })
  const y = useSpring(rawY, { stiffness: 60, damping: 20, mass: 0.6 })

  useEffect(() => {
    if (prefersReduced) return
    if (typeof window === 'undefined') return
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return

    let frame = 0

    const handleMove = (event: PointerEvent) => {
      // Coalesce to one update per frame; pointermove can fire far faster
      // than the compositor can use.
      if (frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        rawX.set((event.clientX / window.innerWidth) * 2 - 1)
        rawY.set((event.clientY / window.innerHeight) * 2 - 1)
      })
    }

    const handleLeave = () => {
      rawX.set(0)
      rawY.set(0)
    }

    window.addEventListener('pointermove', handleMove, { passive: true })
    document.addEventListener('pointerleave', handleLeave)

    return () => {
      if (frame) cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', handleMove)
      document.removeEventListener('pointerleave', handleLeave)
    }
  }, [prefersReduced, rawX, rawY])

  return { x, y }
}
