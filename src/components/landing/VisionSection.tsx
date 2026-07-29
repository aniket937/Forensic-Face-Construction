import { useRef } from 'react'
import { motion, useScroll, useTransform, useReducedMotion } from 'framer-motion'
import { cn } from '@/lib/cn'
import { Container, Section, Eyebrow } from '@/components/ui/Section'
import { RevealGroup, RevealItem } from '@/components/ui/Reveal'
import { VISION_PILLARS } from '@/content/landing'
import { easeEntrance } from '@/lib/motion'

/* ============================================================================
   VisionSection

   Large type, almost nothing else. The statement is revealed word by word as
   the section crosses the viewport - the one place in the product where the
   motion is the message rather than a supporting detail.
   ========================================================================= */

const STATEMENT =
  'This platform will keep learning to recognise the faces it helps reconstruct - and every advance will be measured by one thing only: whether it puts a name to a face that would otherwise have gone unidentified.'

/** Split on spaces, keeping the trailing space so the layout stays natural. */
const WORDS = STATEMENT.split(' ')

/* Words the statement should land on. Highlighting is authored rather than
   keyword-matched so it stays intentional if the copy changes. */
const EMPHASIS = new Set(['recognise', 'unidentified.'])

export function VisionSection() {
  const containerRef = useRef<HTMLDivElement>(null)
  const prefersReduced = useReducedMotion()

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start 0.85', 'end 0.55'],
  })

  return (
    <Section id="vision" spacing="lg" aria-labelledby="vision-heading">
      <Container width="default">
        <Eyebrow index="04">Project Vision</Eyebrow>

        <div ref={containerRef} className="mt-10">
          <h2
            id="vision-heading"
            className="text-display-lg font-light text-parchment-faint"
          >
            {WORDS.map((word, index) => (
              <VisionWord
                key={`${word}-${index}`}
                word={word}
                index={index}
                total={WORDS.length}
                progress={scrollYProgress}
                emphasised={EMPHASIS.has(word)}
                disabled={Boolean(prefersReduced)}
              />
            ))}
          </h2>
        </div>

        <RevealGroup
          stagger={0.1}
          tall
          className="mt-20 grid gap-px overflow-hidden rounded-panel border border-brass-300/10 bg-brass-300/[0.07] sm:grid-cols-3"
        >
          {VISION_PILLARS.map((pillar) => {
            const Icon = pillar.icon

            return (
              <RevealItem key={pillar.id} className="bg-void/80 p-7 backdrop-blur-sm">
                <span
                  aria-hidden
                  className="grid size-10 place-items-center rounded-xl bg-ember-800/40 text-brass-500 ring-1 ring-brass-300/12 ring-inset"
                >
                  <Icon size={18} strokeWidth={1.6} />
                </span>

                <h3 className="mt-5 text-[1rem] font-medium text-parchment">
                  {pillar.title}
                </h3>

                <p className="mt-2.5 text-[0.875rem] leading-relaxed text-parchment-mute">
                  {pillar.body}
                </p>
              </RevealItem>
            )
          })}
        </RevealGroup>
      </Container>
    </Section>
  )
}

interface VisionWordProps {
  word: string
  index: number
  total: number
  progress: ReturnType<typeof useScroll>['scrollYProgress']
  emphasised: boolean
  disabled: boolean
}

/**
 * One word of the statement. Its opacity is a function of scroll position, so
 * the sentence writes itself in as the reader arrives rather than firing all
 * at once on a viewport trigger.
 */
function VisionWord({
  word,
  index,
  total,
  progress,
  emphasised,
  disabled,
}: VisionWordProps) {
  // Overlap each word's window with its neighbour's so the wave is continuous.
  const start = index / total
  const end = start + 1.6 / total

  const opacity = useTransform(progress, [start, end], [0.14, 1])

  return (
    <span className="inline-block whitespace-pre">
      <motion.span
        style={disabled ? undefined : { opacity }}
        className={cn(
          'inline-block',
          emphasised && 'text-gradient-brass',
          !emphasised && 'text-parchment',
          disabled && 'opacity-100',
        )}
        transition={{ ease: easeEntrance }}
      >
        {word}
      </motion.span>{' '}
    </span>
  )
}
