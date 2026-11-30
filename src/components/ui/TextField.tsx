import { forwardRef, useId, useState } from 'react'
import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Eye, EyeOff, TriangleAlert } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'
import { controlSurface } from './controlSurface'
import { durations, easeEntrance } from '@/lib/motion'

/* ============================================================================
   TextField

   The form control for the whole product: floating label, leading icon,
   optional password reveal, hint and error - with the label, description and
   validity wired to the input by id so no caller has to think about it.

   The floating label is driven by `:placeholder-shown` and value/focus state.
   For native date/time pickers, label stays raised to avoid visual collision.
   ========================================================================= */

export interface TextFieldProps
  extends Omit<ComponentPropsWithoutRef<'input'>, 'size'> {
  label: string
  icon?: LucideIcon
  /** Persistent helper text. Replaced by `error` when one is present. */
  hint?: ReactNode
  error?: string | null
  /** Adds a show/hide toggle. Only meaningful with `type="password"`. */
  revealable?: boolean
  'data-field'?: string
  multiline?: boolean
  rows?: number
}

export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
  {
    label,
    icon: Icon,
    hint,
    error,
    revealable = false,
    type = 'text',
    className,
    id,
    'data-field': dataField,
    multiline,
    rows = 3,
    value,
    defaultValue,
    placeholder,
    onFocus,
    onBlur,
    ...rest
  },
  ref,
) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const hintId = `${generatedId}-hint`
  const errorId = `${generatedId}-error`

  const [revealed, setRevealed] = useState(false)
  const [isFocused, setIsFocused] = useState(false)

  const invalid = Boolean(error)
  const describedBy = invalid ? errorId : hint ? hintId : undefined
  const resolvedType = revealable && revealed ? 'text' : type

  const hasValue = value !== undefined && value !== null && value !== '' ? true : Boolean(defaultValue)
  const isDateTime = type === 'date' || type === 'time'
  const isRaised = isFocused || hasValue || isDateTime

  if (multiline) {
    return (
      <div data-field={dataField} className={cn('flex flex-col gap-2', className)}>
        <label
          htmlFor={inputId}
          className="px-1 text-[0.6875rem] font-medium tracking-[0.08em] text-parchment-mute uppercase"
        >
          {label}
        </label>
        <textarea
          id={inputId}
          rows={rows}
          value={value as string | number | readonly string[] | undefined}
          defaultValue={defaultValue as string | number | readonly string[] | undefined}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          onChange={rest.onChange as unknown as React.ChangeEventHandler<HTMLTextAreaElement>}
          placeholder={placeholder}
          disabled={rest.disabled}
          required={rest.required}
          className={cn(controlSurface(invalid), 'min-h-28 resize-y p-4 text-[0.9375rem] leading-relaxed')}
        />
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

  return (
    <div data-field={dataField} className={cn('flex flex-col gap-2', className)}>
      <div className="group/field relative">
        {Icon && (
          <Icon
            size={17}
            strokeWidth={1.7}
            aria-hidden
            className={cn(
              'pointer-events-none absolute top-1/2 left-4 z-10 -translate-y-1/2',
              'transition-colors duration-[var(--duration-normal)]',
              invalid
                ? 'text-alert/80'
                : 'text-parchment-faint group-focus-within/field:text-brass-500',
            )}
          />
        )}

        <input
          ref={ref}
          id={inputId}
          type={resolvedType}
          value={value}
          defaultValue={defaultValue}
          placeholder={isRaised ? placeholder || ' ' : ' '}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          onFocus={(e) => {
            setIsFocused(true)
            onFocus?.(e)
          }}
          onBlur={(e) => {
            setIsFocused(false)
            onBlur?.(e)
          }}
          className={cn(
            controlSurface(invalid),
            'peer h-[3.75rem] pt-6 pb-2 text-[0.9375rem] [color-scheme:dark]',
            Icon ? 'pl-11' : 'pl-4',
            revealable ? 'pr-12' : 'pr-4',
          )}
          {...rest}
        />

        <label
          htmlFor={inputId}
          className={cn(
            'pointer-events-none absolute top-1/2 -translate-y-1/2 origin-left',
            'text-[0.9375rem] text-parchment-faint',
            'transition-[transform,color,font-size] duration-[var(--duration-normal)] ease-standard',
            Icon ? 'left-11' : 'left-4',
            /* Raised state: any value present, focused, or date/time */
            isRaised
              ? '-translate-y-[1.55rem] text-[0.6875rem] font-medium tracking-[0.08em] uppercase'
              : 'peer-not-placeholder-shown:-translate-y-[1.55rem] peer-not-placeholder-shown:text-[0.6875rem] peer-not-placeholder-shown:font-medium peer-not-placeholder-shown:tracking-[0.08em] peer-not-placeholder-shown:uppercase peer-focus:-translate-y-[1.55rem] peer-focus:text-[0.6875rem] peer-focus:font-medium peer-focus:tracking-[0.08em] peer-focus:uppercase',
            invalid
              ? 'text-alert/85 peer-focus:text-alert'
              : isRaised
              ? isFocused
                ? 'text-brass-500'
                : 'text-parchment-mute'
              : 'peer-focus:text-brass-500 peer-not-placeholder-shown:text-parchment-mute',
          )}
        >
          {label}
        </label>

        {revealable && (
          <button
            type="button"
            onClick={() => setRevealed((val) => !val)}
            aria-label={revealed ? 'Hide password' : 'Show password'}
            aria-pressed={revealed}
            className={cn(
              'absolute top-1/2 right-2.5 grid size-9 -translate-y-1/2 place-items-center',
              'rounded-xl text-parchment-faint',
              'transition-colors duration-[var(--duration-fast)]',
              'hover:bg-parchment/[0.06] hover:text-parchment-dim',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass-500',
            )}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={revealed ? 'visible' : 'hidden'}
                initial={{ opacity: 0, scale: 0.7, rotate: -12 }}
                animate={{ opacity: 1, scale: 1, rotate: 0 }}
                exit={{ opacity: 0, scale: 0.7, rotate: 12 }}
                transition={{ duration: durations.fast, ease: easeEntrance }}
                className="grid place-items-center"
              >
                {revealed ? (
                  <EyeOff size={17} strokeWidth={1.7} aria-hidden />
                ) : (
                  <Eye size={17} strokeWidth={1.7} aria-hidden />
                )}
              </motion.span>
            </AnimatePresence>
          </button>
        )}
      </div>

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
})

export interface TextareaFieldProps
  extends Omit<ComponentPropsWithoutRef<'textarea'>, 'size'> {
  label: string
  hint?: ReactNode
  error?: string | null
  'data-field'?: string
}

export const TextareaField = forwardRef<HTMLTextAreaElement, TextareaFieldProps>(
  function TextareaField({ label, hint, error, className, id, 'data-field': dataField, ...rest }, ref) {
    const generatedId = useId()
    const fieldId = id ?? generatedId
    const messageId = `${generatedId}-message`
    const invalid = Boolean(error)

    return (
      <div data-field={dataField} className={cn('flex flex-col gap-2', className)}>
        <label
          htmlFor={fieldId}
          className="px-1 text-[0.6875rem] font-medium tracking-[0.08em] text-parchment-mute uppercase"
        >
          {label}
        </label>

        <textarea
          ref={ref}
          id={fieldId}
          aria-invalid={invalid || undefined}
          aria-describedby={hint || error ? messageId : undefined}
          className={cn(controlSurface(invalid), 'min-h-28 resize-y p-4 text-[0.9375rem] leading-relaxed')}
          {...rest}
        />

        {(error || hint) && (
          <p
            id={messageId}
            role={invalid ? 'alert' : undefined}
            className={cn(
              'px-1 text-[0.75rem] leading-relaxed',
              invalid ? 'text-alert' : 'text-parchment-faint',
            )}
          >
            {error ?? hint}
          </p>
        )}
      </div>
    )
  },
)
