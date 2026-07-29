import type { ReactNode } from 'react'
import { motion } from 'framer-motion'
import type { Variants } from 'framer-motion'
import { pageTransition } from '@/lib/motion'
import { cn } from '@/lib/cn'

/* ============================================================================
   PageTransition

   Wraps a route's content in the shared enter/exit animation. Pages use this
   instead of declaring their own variants, which is what keeps every route
   change feeling like the same product rather than six different ones.

   `variants` exists for the one case where a route earns a bespoke exit - the
   sign-in screen, which scales away as the session opens rather than simply
   sliding. Reach for it sparingly; the default is the house style.
   ========================================================================= */

export interface PageTransitionProps {
  children: ReactNode
  variants?: Variants
  className?: string
}

export function PageTransition({ children, variants, className }: PageTransitionProps) {
  return (
    <motion.div
      variants={variants ?? pageTransition}
      initial="initial"
      animate="animate"
      exit="exit"
      className={cn('flex min-h-[100svh] flex-col', className)}
    >
      {children}
    </motion.div>
  )
}
