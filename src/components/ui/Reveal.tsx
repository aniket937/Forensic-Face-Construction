import { useMemo } from 'react'
import type { ComponentPropsWithoutRef, ElementType, ReactNode } from 'react'
import { motion } from 'framer-motion'
import { reveal, staggerContainer, revealChild, viewportOnce, viewportTall } from '@/lib/motion'
import type { MotionSafe } from '@/lib/types'

/* ============================================================================
   Reveal / RevealGroup / RevealItem

   Thin wrappers over the shared variants so no page reaches for raw
   `initial`/`whileInView` props. Framer Motion honours reduced motion for
   these automatically via `MotionConfig` at the app root.
   ========================================================================= */

type DivProps = MotionSafe<ComponentPropsWithoutRef<'div'>>

export interface RevealProps extends DivProps {
  /** Travel distance in px. Larger elements should travel less, not more. */
  distance?: number
  delay?: number
  /** Use the looser viewport trigger for full-height blocks. */
  tall?: boolean
  as?: ElementType
  children?: ReactNode
}

export function Reveal({
  distance = 24,
  delay = 0,
  tall = false,
  as = 'div',
  className,
  children,
  ...rest
}: RevealProps) {
  // `motion.create` builds a new component type. Calling it inline would mint
  // a fresh type every render, remounting the subtree and killing the very
  // animation this component exists to play.
  const Component = useMemo(() => motion.create(as), [as])

  const variants = useMemo(() => reveal(distance, delay), [distance, delay])

  return (
    <Component
      variants={variants}
      initial="hidden"
      whileInView="visible"
      viewport={tall ? viewportTall : viewportOnce}
      className={className}
      {...rest}
    >
      {children}
    </Component>
  )
}

export interface RevealGroupProps extends DivProps {
  stagger?: number
  delayChildren?: number
  tall?: boolean
  children?: ReactNode
}

/** Parent for a cascade. Children must be `RevealItem`. */
export function RevealGroup({
  stagger = 0.09,
  delayChildren = 0,
  tall = false,
  className,
  children,
  ...rest
}: RevealGroupProps) {
  const variants = useMemo(
    () => staggerContainer(stagger, delayChildren),
    [stagger, delayChildren],
  )

  return (
    <motion.div
      variants={variants}
      initial="hidden"
      whileInView="visible"
      viewport={tall ? viewportTall : viewportOnce}
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  )
}

export function RevealItem({ className, children, ...rest }: DivProps) {
  return (
    <motion.div variants={revealChild} className={className} {...rest}>
      {children}
    </motion.div>
  )
}
