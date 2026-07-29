import { useRef } from 'react'
import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import { motion, useMotionTemplate, useMotionValue, useReducedMotion } from 'framer-motion'
import { cn } from '@/lib/cn'
import type { MotionSafe } from '@/lib/types'

/* ============================================================================
   Card

   The glass surface. One component, three densities, an optional pointer-
   tracked light that only mounts when it can actually be seen.
   ========================================================================= */

export type CardTone = 'glass' | 'solid' | 'bare'

const TONE: Record<CardTone, string> = {
  glass: 'surface-glass',
  solid: 'surface-glass-solid',
  bare: 'border border-brass-300/8 bg-raised/40',
}

export interface CardProps extends MotionSafe<ComponentPropsWithoutRef<'div'>> {
  tone?: CardTone
  /** Lift, brighten the border, and warm the shadow on hover. */
  interactive?: boolean
  /**
   * Track the pointer with a soft radial highlight. Costs one motion value
   * per card, so it is opt-in and disabled for coarse pointers.
   */
  spotlight?: boolean
  /** Draws a hairline gradient rim that brightens on hover. */
  rim?: boolean
  padding?: 'none' | 'sm' | 'md' | 'lg'
  children?: ReactNode
}

const PADDING = {
  none: '',
  sm: 'p-5',
  md: 'p-6 sm:p-7',
  lg: 'p-7 sm:p-9',
} as const

export function Card({
  tone = 'glass',
  interactive = false,
  spotlight = false,
  rim = true,
  padding = 'md',
  className,
  children,
  ...rest
}: CardProps) {
  const prefersReduced = useReducedMotion()
  const ref = useRef<HTMLDivElement>(null)

  const mouseX = useMotionValue(-1000)
  const mouseY = useMotionValue(-1000)

  const spotlightBackground = useMotionTemplate`radial-gradient(340px circle at ${mouseX}px ${mouseY}px, rgb(192 132 87 / 0.13), transparent 72%)`

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!spotlight || event.pointerType !== 'mouse') return
    const bounds = ref.current?.getBoundingClientRect()
    if (!bounds) return
    mouseX.set(event.clientX - bounds.left)
    mouseY.set(event.clientY - bounds.top)
  }

  const handlePointerLeave = () => {
    if (!spotlight) return
    mouseX.set(-1000)
    mouseY.set(-1000)
  }

  return (
    <motion.div
      ref={ref}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      whileHover={interactive && !prefersReduced ? { y: -6 } : undefined}
      transition={{ type: 'spring', stiffness: 260, damping: 24 }}
      className={cn(
        'group/card relative isolate overflow-hidden rounded-card',
        'transition-[border-color,box-shadow,background-color]',
        'duration-[var(--duration-normal)] ease-standard',
        TONE[tone],
        PADDING[padding],
        interactive && [
          'cursor-default',
          'hover:border-brass-300/26',
          'hover:shadow-lift',
          'focus-within:border-brass-300/26 focus-within:shadow-lift',
        ],
        className,
      )}
      {...rest}
    >
      {spotlight && !prefersReduced && (
        <motion.span
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 opacity-0 transition-opacity duration-[var(--duration-slow)] group-hover/card:opacity-100"
          style={{ background: spotlightBackground }}
        />
      )}

      {rim && (
        <span
          aria-hidden
          className={cn(
            'pointer-events-none absolute inset-x-6 top-0 h-px',
            'bg-linear-to-r from-transparent via-brass-300/30 to-transparent',
            'transition-opacity duration-[var(--duration-slow)]',
            interactive && 'opacity-60 group-hover/card:opacity-100',
          )}
        />
      )}

      {children}
    </motion.div>
  )
}

/* -------------------------------------------------------------------------
   Structural sub-parts. Optional - cards compose freely - but using them
   keeps internal rhythm identical across every card in the product.
   ---------------------------------------------------------------------- */

export function CardHeader({ className, ...rest }: ComponentPropsWithoutRef<'div'>) {
  return <div className={cn('mb-4 flex items-start gap-3', className)} {...rest} />
}

export function CardTitle({ className, ...rest }: ComponentPropsWithoutRef<'h3'>) {
  return (
    <h3
      className={cn(
        'text-[1.0625rem] leading-snug font-medium tracking-[-0.015em] text-parchment',
        className,
      )}
      {...rest}
    />
  )
}

export function CardBody({ className, ...rest }: ComponentPropsWithoutRef<'p'>) {
  return (
    <p
      className={cn('text-[0.9375rem] leading-relaxed text-parchment-mute', className)}
      {...rest}
    />
  )
}
