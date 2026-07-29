import { forwardRef, useId } from 'react'
import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import { motion } from 'framer-motion'
import { cn } from '@/lib/cn'

/* ============================================================================
   Checkbox

   A real `<input type="checkbox">`, visually hidden and mirrored by a drawn
   box. Keeping the native control means the label association, keyboard
   behaviour, form participation and screen-reader semantics are the browser's
   job rather than ours - only the appearance is custom.
   ========================================================================= */

export interface CheckboxProps
  extends Omit<ComponentPropsWithoutRef<'input'>, 'type' | 'children'> {
  label: ReactNode
  /** Secondary line beneath the label. */
  description?: ReactNode
}

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox(
  { label, description, className, id, disabled, ...rest },
  ref,
) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const descriptionId = `${generatedId}-description`

  return (
    <div className={cn('flex items-start gap-3', className)}>
      <span className="relative grid shrink-0 place-items-center">
        <input
          ref={ref}
          id={inputId}
          type="checkbox"
          disabled={disabled}
          aria-describedby={description ? descriptionId : undefined}
          className="peer size-5 cursor-pointer appearance-none rounded-[0.4375rem] outline-none disabled:cursor-not-allowed"
          {...rest}
        />

        {/* Box */}
        <span
          aria-hidden
          className={cn(
            'pointer-events-none absolute inset-0 rounded-[0.4375rem] border',
            'border-brass-300/22 bg-abyss/50',
            'transition-[background-color,border-color,box-shadow] duration-[var(--duration-normal)] ease-standard',
            'peer-hover:border-brass-300/40',
            'peer-checked:border-brass-500/80 peer-checked:bg-ember-700',
            'peer-focus-visible:shadow-[0_0_0_4px_rgb(192_132_87_/_0.18)]',
            'peer-focus-visible:border-brass-500',
            'peer-disabled:opacity-45',
          )}
        />

        {/* Tick. Drawn rather than an icon so it can stroke itself on. */}
        <svg
          aria-hidden
          viewBox="0 0 16 16"
          fill="none"
          className="pointer-events-none absolute size-3.5 opacity-0 transition-opacity duration-[var(--duration-fast)] peer-checked:opacity-100"
        >
          <motion.path
            d="M2.5 8.4 6.2 12 13.5 4.2"
            stroke="var(--color-parchment)"
            strokeWidth={2.2}
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={false}
            variants={{
              checked: { pathLength: 1 },
              unchecked: { pathLength: 0 },
            }}
            animate={rest.checked ? 'checked' : 'unchecked'}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          />
        </svg>
      </span>

      <span className="flex min-w-0 flex-col gap-0.5">
        <label
          htmlFor={inputId}
          className={cn(
            'cursor-pointer text-[0.8125rem] leading-snug text-parchment-dim select-none',
            'transition-colors duration-[var(--duration-normal)] hover:text-parchment',
            disabled && 'cursor-not-allowed opacity-45',
          )}
        >
          {label}
        </label>

        {description && (
          <span id={descriptionId} className="text-[0.75rem] leading-relaxed text-parchment-faint">
            {description}
          </span>
        )}
      </span>
    </div>
  )
})
