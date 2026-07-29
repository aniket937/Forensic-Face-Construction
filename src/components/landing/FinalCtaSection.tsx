import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import { cn } from '@/lib/cn'
import { Button } from '@/components/ui/Button'
import { Container, Section } from '@/components/ui/Section'
import { Reveal } from '@/components/ui/Reveal'
import { ParticleField } from '@/components/visual/ParticleField'
import { Emblem } from '@/components/brand/Emblem'
import { viewportOnce, easeEntrance } from '@/lib/motion'

/* ============================================================================
   FinalCtaSection

   One sentence, one action. The page has already made its case by this point;
   the closing panel's job is to be unmissable and get out of the way.
   ========================================================================= */

export function FinalCtaSection() {
  const prefersReduced = useReducedMotion()

  return (
    <Section spacing="lg" aria-labelledby="cta-heading">
      <Container width="wide">
        <div
          className={cn(
            'relative isolate overflow-hidden rounded-panel',
            'border border-brass-300/12',
            'px-6 py-20 text-center sm:px-12 sm:py-28 lg:py-32',
          )}
        >
          {/* Lighting */}
          <div
            aria-hidden
            className="absolute inset-0 -z-20 bg-linear-to-b from-raised via-base to-void"
          />
          <div
            aria-hidden
            className={cn(
              'absolute inset-x-0 -top-1/2 -z-10 h-[130%]',
              'bg-[radial-gradient(ellipse_52%_46%_at_50%_50%,rgb(125_81_51/0.42),transparent_72%)]',
              !prefersReduced && 'animate-drift',
            )}
          />

          {/* Lattice floor */}
          <div
            aria-hidden
            className={cn(
              'absolute inset-0 -z-10 opacity-60',
              '[background-image:linear-gradient(to_right,rgb(230_199_165/0.05)_1px,transparent_1px),linear-gradient(to_bottom,rgb(230_199_165/0.05)_1px,transparent_1px)]',
              '[background-size:56px_56px]',
              '[mask-image:radial-gradient(ellipse_62%_58%_at_50%_50%,black,transparent_78%)]',
            )}
          />

          <ParticleField count={22} seed={77413} className="-z-10" />
          <div aria-hidden className="grain absolute inset-0 -z-10" />

          <Reveal distance={20} className="flex flex-col items-center">
            <motion.span
              initial={{ opacity: 0, scale: 0.85, rotate: -8 }}
              whileInView={{ opacity: 1, scale: 1, rotate: 0 }}
              viewport={viewportOnce}
              transition={{ type: 'spring', stiffness: 180, damping: 22 }}
              className="text-brass-500/80"
            >
              <Emblem size={44} />
            </motion.span>

            <h2
              id="cta-heading"
              className="measure-tight mt-10 text-display-md font-light text-parchment"
            >
              Every accurate description brings investigators closer to the truth.
            </h2>

            <p className="mt-6 max-w-md text-[0.9375rem] leading-relaxed text-parchment-mute">
              Open a case, capture the account, and leave the session with a likeness the
              investigation can act on.
            </p>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={viewportOnce}
              transition={{ duration: 0.6, ease: easeEntrance, delay: 0.2 }}
              className="mt-11 flex w-full flex-col items-center gap-3 sm:w-auto sm:flex-row"
            >
              <Button to="/login" size="lg" iconAfter={ArrowRight} fullWidth className="sm:w-auto">
                Start Investigation
              </Button>

              <Button href="#platform" size="lg" variant="ghost" fullWidth className="sm:w-auto">
                Review the workflow
              </Button>
            </motion.div>

            <p className="mt-8 text-[0.6875rem] tracking-[0.14em] text-parchment-faint/70 uppercase">
              Authorised personnel only
            </p>
          </Reveal>
        </div>
      </Container>
    </Section>
  )
}
