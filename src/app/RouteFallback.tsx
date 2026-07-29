import { motion } from 'framer-motion'
import { Container } from '@/components/ui/Section'
import { Skeleton, SkeletonText } from '@/components/ui/Skeleton'
import { AmbientBackground } from '@/components/visual/AmbientBackground'
import { Emblem } from '@/components/brand/Emblem'
import { easeEntrance } from '@/lib/motion'

/* ============================================================================
   RouteFallback

   Shown while a route chunk streams in. It mirrors the shape every page in
   the product shares - a heading block, a lede, an action row and a subject
   panel - so the arriving page settles into the layout rather than replacing
   a spinner with a jump.
   ========================================================================= */

export function RouteFallback() {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.4, ease: easeEntrance, delay: 0.12 }}
      className="relative flex min-h-[100svh] flex-col"
      role="status"
      aria-live="polite"
      aria-label="Loading"
    >
      <AmbientBackground grid particles={false} intensity={0.6} fixed />

      <Container width="wide" className="relative flex flex-1 items-center py-32">
        <div className="grid w-full items-center gap-16 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)]">
          <div className="flex flex-col">
            <Skeleton className="h-7 w-56 rounded-full" />

            <div className="mt-9 flex flex-col gap-4">
              <Skeleton className="h-11 w-[88%] rounded-xl" />
              <Skeleton className="h-11 w-[72%] rounded-xl" />
              <Skeleton className="h-11 w-[80%] rounded-xl" />
            </div>

            <SkeletonText lines={2} className="mt-9 max-w-lg" />

            <div className="mt-11 flex flex-wrap gap-3">
              <Skeleton shape="block" className="h-13 w-56" />
              <Skeleton shape="block" className="h-13 w-36" />
            </div>
          </div>

          {/* Subject placeholder - the emblem breathes so the wait reads as
              a system working, not a frozen frame. */}
          <div className="relative hidden aspect-square place-items-center lg:grid">
            <motion.div
              animate={{ opacity: [0.3, 0.75, 0.3], scale: [0.97, 1, 0.97] }}
              transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
              className="text-brass-500"
            >
              <Emblem size={96} />
            </motion.div>

            <span className="absolute inset-[18%] rounded-full border border-brass-300/8" />
            <span className="absolute inset-[8%] rounded-full border border-brass-300/5" />
          </div>
        </div>
      </Container>

      <span className="sr-only">Loading the requested page</span>
    </motion.div>
  )
}
