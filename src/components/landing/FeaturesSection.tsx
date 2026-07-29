import { motion, useReducedMotion } from 'framer-motion'
import { cn } from '@/lib/cn'
import { Card, CardBody, CardTitle } from '@/components/ui/Card'
import { Container, Section, SectionHeading } from '@/components/ui/Section'
import { RevealGroup, RevealItem } from '@/components/ui/Reveal'
import { StatusPill } from '@/components/ui/StatusPill'
import { FEATURES } from '@/content/landing'
import type { Feature } from '@/content/landing'
import { easeEntrance } from '@/lib/motion'

/* ============================================================================
   FeaturesSection

   A grid on tablet and up; a snapping rail on mobile, so six cards do not
   become six screens of scrolling. Same `FeatureCard` in both - the layout
   changes, the component does not.
   ========================================================================= */

export function FeaturesSection() {
  return (
    <Section id="capabilities" spacing="lg" aria-labelledby="features-heading">
      <Container width="wide">
        <SectionHeading
          index="02"
          eyebrow="Capabilities"
          title={<span id="features-heading">Built around how an investigation actually runs.</span>}
          lede="Every capability here answers a constraint officers described: the artist who is hours away, the witness who remembers one more detail after the sketch is finished, the composite that only ever existed as a single flat view."
          className="max-w-3xl"
        />

        {/* Tablet and up */}
        <RevealGroup
          stagger={0.08}
          className="mt-16 hidden gap-5 sm:grid sm:grid-cols-2 lg:mt-20 lg:grid-cols-3 lg:gap-6"
        >
          {FEATURES.map((feature) => (
            <RevealItem key={feature.id} className="h-full">
              <FeatureCard feature={feature} />
            </RevealItem>
          ))}
        </RevealGroup>

        {/* Mobile rail */}
        <div className="-mx-gutter mt-14 sm:hidden">
          <ul
            className="rail no-scrollbar flex snap-x gap-4 overflow-x-auto px-gutter pb-2"
            aria-label="Platform capabilities"
          >
            {FEATURES.map((feature) => (
              <li key={feature.id} className="w-[80vw] max-w-xs shrink-0">
                <FeatureCard feature={feature} />
              </li>
            ))}
          </ul>

          <p className="mt-4 px-gutter text-[0.75rem] text-parchment-faint">
            Swipe to see all {FEATURES.length} capabilities
          </p>
        </div>
      </Container>
    </Section>
  )
}

function FeatureCard({ feature }: { feature: Feature }) {
  const prefersReduced = useReducedMotion()
  const Icon = feature.icon

  return (
    <Card interactive spotlight padding="md" className="flex h-full flex-col">
      {/* Icon plate. Lifts and warms in step with the card. */}
      <span
        aria-hidden
        className={cn(
          'relative grid size-12 place-items-center rounded-2xl',
          'bg-ember-800/40 text-brass-500 ring-1 ring-brass-300/12 ring-inset',
          'transition-all duration-[var(--duration-slow)] ease-standard',
          'group-hover/card:bg-ember-700/50 group-hover/card:text-brass-300',
          'group-hover/card:ring-brass-300/28',
        )}
      >
        <motion.span
          className="grid place-items-center"
          animate={prefersReduced ? undefined : { y: [0, -2.5, 0] }}
          transition={{
            duration: 5.5,
            repeat: Infinity,
            ease: 'easeInOut',
            // Stagger the float so a grid of cards never bobs in unison.
            delay: (feature.id.charCodeAt(0) % 7) * 0.4,
          }}
        >
          <Icon size={21} strokeWidth={1.5} />
        </motion.span>
      </span>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <CardTitle>{feature.title}</CardTitle>
        {feature.status && (
          <StatusPill tone={feature.status.tone}>{feature.status.label}</StatusPill>
        )}
      </div>

      <CardBody className="mt-3">{feature.description}</CardBody>

      {/* Border trace - a light runs the bottom edge on hover. */}
      <motion.span
        aria-hidden
        className={cn(
          'pointer-events-none absolute inset-x-0 bottom-0 h-px',
          'bg-linear-to-r from-transparent via-brass-500/60 to-transparent',
          'origin-center scale-x-0 opacity-0',
          'transition-all duration-[var(--duration-slow)] ease-standard',
          'group-hover/card:scale-x-100 group-hover/card:opacity-100',
        )}
        transition={{ ease: easeEntrance }}
      />
    </Card>
  )
}
