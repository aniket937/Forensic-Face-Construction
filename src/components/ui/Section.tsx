import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import { motion } from 'framer-motion'
import { cn } from '@/lib/cn'
import { reveal, viewportOnce } from '@/lib/motion'

/* ============================================================================
   Section / Container / SectionHeading

   Vertical rhythm and horizontal measure live here and nowhere else. Pages
   compose sections; they never set their own page padding or max width.
   ========================================================================= */

export interface SectionProps extends ComponentPropsWithoutRef<'section'> {
  /** Vertical breathing room between this section and its neighbours. */
  spacing?: 'lg' | 'md' | 'sm'
  children?: ReactNode
}

const SPACING = {
  lg: 'py-24 sm:py-32 lg:py-40',
  md: 'py-20 sm:py-24 lg:py-28',
  sm: 'py-14 sm:py-16',
} as const

export function Section({ spacing = 'lg', className, children, ...rest }: SectionProps) {
  return (
    <section className={cn('relative', SPACING[spacing], className)} {...rest}>
      {children}
    </section>
  )
}

export interface ContainerProps extends ComponentPropsWithoutRef<'div'> {
  width?: 'default' | 'wide' | 'narrow'
}

const WIDTH = {
  narrow: 'max-w-3xl',
  default: 'max-w-6xl',
  wide: 'max-w-[86rem]',
} as const

export function Container({
  width = 'default',
  className,
  ...rest
}: ContainerProps) {
  return (
    <div
      className={cn('mx-auto w-full px-gutter', WIDTH[width], className)}
      {...rest}
    />
  )
}

/* -------------------------------------------------------------------------
   Eyebrow - the small tracked label above every section heading. The single
   most repeated "government document" cue in the design.
   ---------------------------------------------------------------------- */

export interface EyebrowProps extends ComponentPropsWithoutRef<'span'> {
  /** Renders the leading index rule, e.g. a section number. */
  index?: string
}

export function Eyebrow({ index, className, children, ...rest }: EyebrowProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-3 text-eyebrow font-medium uppercase',
        'text-brass-500',
        className,
      )}
      {...rest}
    >
      {index && (
        <>
          <span className="tabular-nums text-brass-500/70">{index}</span>
          <span aria-hidden className="h-px w-8 bg-brass-500/35" />
        </>
      )}
      {children}
    </span>
  )
}

/* -------------------------------------------------------------------------
   SectionHeading - eyebrow + title + optional lede, revealed as one unit.
   ---------------------------------------------------------------------- */

export interface SectionHeadingProps {
  index?: string
  eyebrow?: string
  title: ReactNode
  lede?: ReactNode
  align?: 'left' | 'center'
  className?: string
  /** Heading level for document outline correctness. */
  as?: 'h2' | 'h3'
}

export function SectionHeading({
  index,
  eyebrow,
  title,
  lede,
  align = 'left',
  className,
  as: Heading = 'h2',
}: SectionHeadingProps) {
  return (
    <motion.div
      variants={reveal(28)}
      initial="hidden"
      whileInView="visible"
      viewport={viewportOnce}
      className={cn(
        'flex flex-col',
        align === 'center' && 'items-center text-center',
        className,
      )}
    >
      {eyebrow && <Eyebrow index={index}>{eyebrow}</Eyebrow>}

      <Heading
        className={cn(
          'text-display-md font-light text-parchment',
          eyebrow ? 'mt-6' : '',
          align === 'center' ? 'measure-tight' : 'measure',
        )}
      >
        {title}
      </Heading>

      {lede && (
        <p
          className={cn(
            'mt-5 text-lede font-light text-parchment-mute',
            align === 'center' ? 'measure-tight' : 'measure',
          )}
        >
          {lede}
        </p>
      )}
    </motion.div>
  )
}
