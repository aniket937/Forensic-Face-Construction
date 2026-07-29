import { forwardRef, useId } from 'react'
import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { TriangleAlert } from 'lucide-react'
import { cn } from '@/lib/cn'
import { controlSurface } from './controlSurface'
import { durations, easeEntrance } from '@/lib/motion'

/* ============================================================================
   Field / TextInput / Textarea

   Static labels above the control, deliberately, rather than the floating
   labels the sign-in card uses.

   The two are not inconsistent, they answer different problems. A sparse
   two-field auth card can afford the flourish; a dense case-registration form
   is scanned rather than read, and a column of labels that never move is far
   quicker to work down. Date and time controls also always show a format hint,
   so a floating label would have nowhere to rest.
   ========================================================================= */

export interface FieldProps {
  label: string
  /** Marks the control as not required. Required is the default. */
  optional?: boolean
  hint?: ReactNode
  error?: string | null
  /** Spans both columns of a two-column form grid. */
  wide?: boolean
  className?: string
  children: (ids: {
    id: string
    describedBy: string | undefined
    invalid: boolean
  }) => ReactNode
}

export function Field({
  label,
  optional = false,
  hint,
  error,
  wide = false,
  className,
  children,
}: FieldProps) {
  const generatedId = useId()
  const hintId = `${generatedId}-hint`
  const errorId = `${generatedId}-error`

  const invalid = Boolean(error)
  const describedBy = invalid ? errorId : hint ? hintId : undefined

  return (
    <div className={cn('flex flex-col gap-2', wide && 'sm:col-span-2', className)}>
      <label
        htmlFor={generatedId}
        className="flex items-baseline justify-between gap-3 px-1"
      >
        <span className="text-[0.6875rem] font-medium tracking-[0.08em] text-parchment-mute uppercase">
          {label}
        </span>
        {optional && (
          <span className="text-[0.625rem] font-normal tracking-[0.06em] text-parchment-faint uppercase">
            Optional
          </span>
        )}
      </label>

      {children({ id: generatedId, describedBy, invalid })}

      <AnimatePresence mode="wait" initial={false}>
        {invalid ? (
          <motion.p
            key="error"
            id={errorId}
            role="alert"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: durations.fast, ease: easeEntrance }}
            className="flex items-start gap-1.5 px-1 text-[0.75rem] leading-relaxed text-alert"
          >
            <TriangleAlert size={13} strokeWidth={2} aria-hidden className="mt-0.5 shrink-0" />
            {error}
          </motion.p>
        ) : hint ? (
          <motion.p
            key="hint"
            id={hintId}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: durations.fast }}
            className="px-1 text-[0.75rem] leading-relaxed text-parchment-faint"
          >
            {hint}
          </motion.p>
        ) : null}
      </AnimatePresence>
    </div>
  )
}

/* -------------------------------------------------------------------------
   Controls
   ---------------------------------------------------------------------- */

export interface TextInputProps extends ComponentPropsWithoutRef<'input'> {
  invalid?: boolean
  /** Renders the value in a monospaced face. For references and identifiers. */
  mono?: boolean
}

export const TextInput = forwardRef<HTMLInputElement, TextInputProps>(function TextInput(
  { invalid = false, mono = false, className, readOnly, ...rest },
  ref,
) {
  return (
    <input
      ref={ref}
      readOnly={readOnly}
      aria-invalid={invalid || undefined}
      className={cn(
        controlSurface(invalid),
        'h-12 px-4 text-[0.9375rem]',
        'placeholder:text-parchment-faint/60',
        mono && 'font-mono tracking-[0.04em]',
        /* A read-only field is not disabled: it must stay focusable and
           selectable so the officer can copy the reference. It simply cannot
           be edited, and says so by sitting flat. */
        readOnly &&
          'cursor-default border-brass-300/10 bg-abyss/25 text-brass-400 hover:border-brass-300/10 focus:border-brass-300/20 focus:shadow-none',
        /* Native pickers render their own indicator; invert it into the dark
           palette rather than leaving a black glyph on a navy field. */
        '[&::-webkit-calendar-picker-indicator]:opacity-55',
        '[&::-webkit-calendar-picker-indicator]:invert',
        '[&::-webkit-calendar-picker-indicator]:cursor-pointer',
        'hover:[&::-webkit-calendar-picker-indicator]:opacity-90',
        className,
      )}
      {...rest}
    />
  )
})

export interface TextareaProps extends ComponentPropsWithoutRef<'textarea'> {
  invalid?: boolean
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { invalid = false, className, ...rest },
  ref,
) {
  return (
    <textarea
      ref={ref}
      aria-invalid={invalid || undefined}
      className={cn(
        controlSurface(invalid),
        'min-h-32 resize-y p-4 text-[0.9375rem] leading-relaxed',
        'placeholder:text-parchment-faint/60',
        className,
      )}
      {...rest}
    />
  )
})
