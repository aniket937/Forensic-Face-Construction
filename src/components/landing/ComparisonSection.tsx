import { motion } from 'framer-motion'
import { ArrowRight, Check } from 'lucide-react'
import { cn } from '@/lib/cn'
import { Container, Section, SectionHeading, Eyebrow } from '@/components/ui/Section'
import { Reveal } from '@/components/ui/Reveal'
import { FaceLattice } from '@/components/visual/FaceLattice'
import { METHOD_DELTAS, METHOD_TRACKS } from '@/content/landing'
import type { MethodTrack } from '@/content/landing'
import { easeEntrance, viewportOnce } from '@/lib/motion'

/* ============================================================================
   ComparisonSection

   Established practice against guided reconstruction, as two alternating
   rows followed by a measured delta table.

   The comparison is deliberately fair: sketch artistry is a real skill, and
   the section says so. What it contrasts is logistics, not craft - which is
   both honest and more persuasive than a straw man.
   ========================================================================= */

export function ComparisonSection() {
  const [traditional, platform] = METHOD_TRACKS

  return (
    <Section id="method" spacing="lg" aria-labelledby="method-heading">
      <Container width="wide">
        <SectionHeading
          index="03"
          eyebrow="Method"
          title={
            <span id="method-heading">
              The constraint was never the drawing. It was everything around it.
            </span>
          }
          lede="Composite sketching works. It is simply bound to an artist's calendar, a witness's fading recall, and a sheet of paper that can only ever show one angle."
          className="max-w-3xl"
        />

        <div className="mt-16 flex flex-col gap-16 lg:mt-24 lg:gap-24">
          {/* Row 1 - visual left, content right */}
          <TrackRow track={traditional} visual={<SketchPlate />} reversed={false} muted />

          {/* Row 2 - content left, visual right */}
          <TrackRow track={platform} visual={<LatticePlate />} reversed />
        </div>

        <DeltaTable />
      </Container>
    </Section>
  )
}

/* -------------------------------------------------------------------------
   Alternating row
   ---------------------------------------------------------------------- */

interface TrackRowProps {
  track: MethodTrack
  visual: React.ReactNode
  /** Places the visual on the right and the content on the left. */
  reversed: boolean
  muted?: boolean
}

function TrackRow({ track, visual, reversed, muted = false }: TrackRowProps) {
  const Icon = track.icon

  return (
    <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
      <Reveal
        distance={28}
        tall
        className={cn('order-1', reversed ? 'lg:order-2' : 'lg:order-1')}
      >
        {visual}
      </Reveal>

      <Reveal
        distance={28}
        delay={0.1}
        tall
        className={cn('order-2', reversed ? 'lg:order-1' : 'lg:order-2')}
      >
        <span
          aria-hidden
          className={cn(
            'grid size-12 place-items-center rounded-2xl ring-1 ring-inset',
            muted
              ? 'bg-parchment/[0.04] text-parchment-mute ring-parchment/10'
              : 'bg-ember-800/45 text-brass-300 ring-brass-300/16',
          )}
        >
          <Icon size={21} strokeWidth={1.5} />
        </span>

        <Eyebrow className={cn('mt-6 block', muted && 'text-parchment-faint')}>
          {track.eyebrow}
        </Eyebrow>

        <h3 className="mt-4 text-display-sm font-light text-parchment">{track.title}</h3>

        <p className="measure mt-4 text-[0.9375rem] leading-relaxed text-parchment-mute">
          {track.summary}
        </p>

        <ul className="mt-7 flex flex-col gap-4">
          {track.points.map((point, index) => (
            <motion.li
              key={point}
              initial={{ opacity: 0, x: -10 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={viewportOnce}
              transition={{ duration: 0.5, ease: easeEntrance, delay: 0.15 + index * 0.08 }}
              className="grid grid-cols-[1.125rem_1fr] items-start gap-3"
            >
              <span
                aria-hidden
                className={cn(
                  'mt-[0.3rem] grid size-[1.125rem] place-items-center rounded-full',
                  muted ? 'bg-parchment/[0.07]' : 'bg-brass-500/15',
                )}
              >
                {muted ? (
                  <span className="size-1 rounded-full bg-parchment-faint" />
                ) : (
                  <Check size={11} strokeWidth={2.6} className="text-brass-400" />
                )}
              </span>

              <span className="text-[0.9375rem] leading-relaxed text-parchment-mute">
                {point}
              </span>
            </motion.li>
          ))}
        </ul>
      </Reveal>
    </div>
  )
}

/* -------------------------------------------------------------------------
   Visual - established practice

   A graphite study on paper: one view, one copy, annotated by hand.
   Rendered rather than photographed, so there is no stock imagery anywhere.
   ---------------------------------------------------------------------- */

function SketchPlate() {
  return (
    <div
      className={cn(
        'relative aspect-4/3 overflow-hidden rounded-panel',
        'border border-parchment/8 bg-abyss/50',
      )}
    >
      {/* Paper tone, cooled and desaturated against the platform's warmth. */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_38%,rgb(148_163_184/0.14),transparent_70%)]" />

      {/* Ruled sheet */}
      <div
        aria-hidden
        className={cn(
          'absolute inset-0 opacity-45',
          '[background-image:linear-gradient(to_bottom,rgb(226_232_240/0.06)_1px,transparent_1px)]',
          '[background-size:100%_26px]',
        )}
      />

      <svg
        viewBox="0 0 200 150"
        fill="none"
        className="absolute inset-0 size-full"
        role="img"
        aria-label="A hand-drawn composite sketch: a single frontal view on paper"
      >
        {/* Profile study, drawn in graphite. Intentionally loose. */}
        <g
          stroke="rgb(226 232 240 / 0.4)"
          strokeWidth="0.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        >
          <path d="M118 36c-14-5-30 1-37 14-4 8-3 14 1 21 3 6 4 9 1 12-2 2-6 3-6 6s4 4 7 4c1 9 4 15 10 19 6 4 14 4 22 1" />
          <path d="M86 55c3-2 7-2 10 0" />
          <path d="M100 62c-1 5-2 8-4 11 2 1 4 2 6 1" />
          <path d="M88 88c4 2 9 2 13 0" />
          <path d="M104 44c4-2 8-2 12 0" />
        </g>

        {/* Working construction lines - the artist's grid. */}
        <g stroke="rgb(226 232 240 / 0.14)" strokeWidth="0.5" strokeDasharray="3 3">
          <line x1="98" y1="18" x2="98" y2="132" />
          <line x1="52" y1="58" x2="146" y2="58" />
          <line x1="52" y1="88" x2="146" y2="88" />
        </g>

        {/* Erased region - the cost of a revision. */}
        <ellipse
          cx="128"
          cy="72"
          rx="17"
          ry="12"
          fill="rgb(226 232 240 / 0.04)"
          stroke="rgb(226 232 240 / 0.08)"
          strokeWidth="0.5"
        />
      </svg>

      {/* Annotations */}
      <div className="absolute top-5 left-5 flex flex-col gap-1">
        <span className="text-[0.5625rem] font-medium tracking-[0.2em] text-parchment-faint uppercase">
          Frontal view
        </span>
        <span className="text-[0.5625rem] tracking-[0.14em] text-parchment-faint/60 uppercase">
          Sheet 1 of 1
        </span>
      </div>

      <div className="absolute right-5 bottom-5">
        <span
          className={cn(
            'inline-flex items-center rounded-md border border-parchment/12 px-2.5 py-1',
            'text-[0.5625rem] font-medium tracking-[0.16em] text-parchment-faint uppercase',
          )}
        >
          Revision requires redraw
        </span>
      </div>

      <div className="grain absolute inset-0" />
    </div>
  )
}

/* -------------------------------------------------------------------------
   Visual - guided reconstruction
   ---------------------------------------------------------------------- */

function LatticePlate() {
  return (
    <div
      className={cn(
        'surface-glass relative aspect-4/3 overflow-hidden rounded-panel',
      )}
    >
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_40%,rgb(125_81_51/0.3),transparent_68%)]" />

      {/* Measurement lattice */}
      <div
        aria-hidden
        className={cn(
          'absolute inset-0 opacity-50',
          '[background-image:linear-gradient(to_right,rgb(230_199_165/0.05)_1px,transparent_1px),linear-gradient(to_bottom,rgb(230_199_165/0.05)_1px,transparent_1px)]',
          '[background-size:26px_26px]',
          '[mask-image:radial-gradient(ellipse_66%_66%_at_50%_50%,black,transparent_88%)]',
        )}
      />

      <div className="absolute inset-0 grid place-items-center p-8">
        <FaceLattice className="h-full max-h-full w-auto" />
      </div>

      {/* Angle markers - the point of the row: one subject, many views. */}
      <div className="absolute bottom-5 left-1/2 flex -translate-x-1/2 gap-1.5">
        {['Frontal', '¾ Left', 'Profile', '¾ Right'].map((view, index) => (
          <motion.span
            key={view}
            initial={{ opacity: 0, y: 8 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={viewportOnce}
            transition={{ duration: 0.45, ease: easeEntrance, delay: 0.5 + index * 0.09 }}
            className={cn(
              'rounded-md border px-2 py-1 text-[0.5625rem] font-medium uppercase',
              'tracking-[0.12em] backdrop-blur-sm',
              index === 0
                ? 'border-brass-500/40 bg-brass-500/12 text-brass-300'
                : 'border-brass-300/12 bg-void/50 text-parchment-faint',
            )}
          >
            {view}
          </motion.span>
        ))}
      </div>

      <div className="absolute top-5 left-5">
        <span className="text-[0.5625rem] font-medium tracking-[0.2em] text-brass-500 uppercase">
          Live composite
        </span>
      </div>
    </div>
  )
}

/* -------------------------------------------------------------------------
   Delta table - the comparison reduced to four measurable differences.
   ---------------------------------------------------------------------- */

function DeltaTable() {
  return (
    <Reveal
      distance={24}
      className="surface-glass mt-16 overflow-hidden rounded-panel lg:mt-24"
    >
      <div className="grid grid-cols-[1fr_auto_1fr] gap-x-4 border-b border-brass-300/10 px-6 py-4 sm:px-8">
        <span className="text-eyebrow font-medium uppercase text-parchment-faint">
          Established practice
        </span>
        <span aria-hidden className="w-6" />
        <span className="text-right text-eyebrow font-medium uppercase text-brass-500">
          This platform
        </span>
      </div>

      <dl>
        {METHOD_DELTAS.map((delta, index) => (
          <motion.div
            key={delta.label}
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={viewportOnce}
            transition={{ duration: 0.5, ease: easeEntrance, delay: index * 0.08 }}
            className={cn(
              'grid grid-cols-[1fr_auto_1fr] items-center gap-x-4 px-6 py-5 sm:px-8',
              index !== METHOD_DELTAS.length - 1 && 'border-b border-brass-300/6',
            )}
          >
            <div className="min-w-0">
              <dt className="text-[0.6875rem] tracking-[0.1em] text-parchment-faint/70 uppercase">
                {delta.label}
              </dt>
              <dd className="mt-1 text-[0.875rem] text-parchment-mute sm:text-[0.9375rem]">
                {delta.traditional}
              </dd>
            </div>

            <ArrowRight
              size={15}
              strokeWidth={1.8}
              aria-hidden
              className="shrink-0 text-brass-500/45"
            />

            <div className="min-w-0 text-right">
              <dt className="sr-only">{delta.label} with this platform</dt>
              <dd className="text-[0.875rem] font-medium text-parchment sm:text-[0.9375rem]">
                {delta.platform}
              </dd>
            </div>
          </motion.div>
        ))}
      </dl>
    </Reveal>
  )
}
