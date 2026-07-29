import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import { ArrowRight, ShieldCheck } from 'lucide-react'
import { cn } from '@/lib/cn'
import { Button } from '@/components/ui/Button'
import { Container } from '@/components/ui/Section'
import { ScrollCue } from '@/components/ui/ScrollCue'
import { StatusPill } from '@/components/ui/StatusPill'
import { FaceLattice } from '@/components/visual/FaceLattice'
import { durations, easeEntrance } from '@/lib/motion'

/* ============================================================================
   HeroSection

   A full-viewport opening statement. Two columns on desktop, collapsing to a
   single stacked column below `lg`.

   There is deliberately no face here. A sample head on the landing page would
   be a face nobody described, and the product's whole claim is that a face
   only exists once a witness account produces one. The landmark lattice
   stands in its place: it is measurement topology, not a person.
   ========================================================================= */

/** Heading lines, split so each can rise independently. */
const HEADING_LINES = [
  'Forensic Face',
  'Reconstruction &',
  'Identification System',
]

export function HeroSection() {
  const prefersReduced = useReducedMotion()
  const { scrollYProgress } = useScroll()

  // The hero recedes as the page moves on. Subtle - 40px and a little opacity.
  const contentY = useTransform(scrollYProgress, [0, 0.16], [0, 40])
  const contentOpacity = useTransform(scrollYProgress, [0, 0.13], [1, 0])

  const parallax = prefersReduced ? {} : { y: contentY, opacity: contentOpacity }

  return (
    <section
      id="hero"
      aria-labelledby="hero-heading"
      className="relative flex min-h-[100svh] flex-col justify-center pt-28 pb-20 lg:pt-24 lg:pb-24"
    >
      {/* The ambient backdrop is owned by the page, not the hero - it is
          viewport-fixed and must span every section, not just this one. */}
      <Container width="wide" className="relative">
        <motion.div
          style={parallax}
          className={cn(
            'grid items-center gap-y-12',
            'lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] lg:gap-x-12',
            'xl:gap-x-20',
          )}
        >
          {/* ---------------- Type column ---------------- */}
          <div className="relative z-10 flex flex-col items-center text-center lg:items-start lg:text-left">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: durations.slow, ease: easeEntrance, delay: 0.1 }}
            >
              <StatusPill tone="brass" icon={ShieldCheck}>
                Restricted · Law Enforcement Use
              </StatusPill>
            </motion.div>

            <h1
              id="hero-heading"
              className="mt-8 text-display-xl font-light text-parchment"
            >
              {HEADING_LINES.map((line, index) => (
                <span key={line} className="block overflow-hidden pb-[0.08em]">
                  <motion.span
                    className={cn(
                      'block',
                      // The final line carries the accent so the eye lands on
                      // "Identification System" rather than the whole block.
                      index === HEADING_LINES.length - 1 && 'text-gradient-brass',
                    )}
                    initial={{ y: '108%' }}
                    animate={{ y: '0%' }}
                    transition={{
                      duration: 1,
                      ease: easeEntrance,
                      delay: 0.22 + index * 0.11,
                    }}
                  >
                    {line}
                  </motion.span>
                </span>
              ))}
            </h1>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: durations.slow, ease: easeEntrance, delay: 0.62 }}
              className="measure mt-7 text-lede font-light text-parchment-mute"
            >
              Transform witness descriptions into precise facial reconstructions that
              give investigators a face to work with - within the same session the
              account is given.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: durations.slow, ease: easeEntrance, delay: 0.76 }}
              className="mt-10 flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center"
            >
              <Button to="/login" size="lg" iconAfter={ArrowRight} fullWidth className="sm:w-auto">
                Enter Investigation Portal
              </Button>

              <Button
                href="#platform"
                size="lg"
                variant="secondary"
                fullWidth
                className="sm:w-auto"
              >
                Learn More
              </Button>
            </motion.div>

            {/* Grounding strip - three facts, no logos, no invented endorsements. */}
            <motion.dl
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: durations.slow, ease: easeEntrance, delay: 0.95 }}
              className={cn(
                'mt-12 grid w-full max-w-lg grid-cols-3 gap-px overflow-hidden',
                'rounded-2xl border border-brass-300/10 bg-brass-300/[0.06]',
                'lg:max-w-md',
              )}
            >
              {[
                { term: 'Capture to likeness', detail: 'Same session' },
                { term: 'Review', detail: 'Every angle' },
                { term: 'Case record', detail: 'Fully auditable' },
              ].map((item) => (
                <div key={item.term} className="bg-void/70 px-4 py-4 backdrop-blur-sm">
                  <dt className="text-[0.5625rem] font-medium tracking-[0.14em] text-parchment-faint uppercase">
                    {item.term}
                  </dt>
                  <dd className="mt-1.5 text-[0.8125rem] font-medium text-parchment-dim">
                    {item.detail}
                  </dd>
                </div>
              ))}
            </motion.dl>
          </div>

          {/* ---------------- Measurement column ----------------
              The landmark topology the system measures against, not a face.
              Vector only: no WebGL is loaded on the landing page at all. */}
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1.2, ease: easeEntrance, delay: 0.3 }}
            className={cn(
              'pointer-events-none absolute inset-0 z-0 grid place-items-center opacity-20',
              'lg:relative lg:inset-auto lg:opacity-100',
            )}
          >
            <div className="grid aspect-square w-[min(112%,34rem)] place-items-center lg:w-full lg:max-w-[34rem]">
              <FaceLattice className="max-h-full w-auto" />
            </div>
          </motion.div>
        </motion.div>
      </Container>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: durations.slow, ease: easeEntrance, delay: 1.3 }}
        style={prefersReduced ? undefined : { opacity: contentOpacity }}
        className="absolute inset-x-0 bottom-6 z-10 hidden justify-center sm:flex"
      >
        <ScrollCue href="#platform" />
      </motion.div>
    </section>
  )
}
