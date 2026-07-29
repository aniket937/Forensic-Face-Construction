import { useId } from 'react'
import type { ReactNode } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { cn } from '@/lib/cn'

/* ============================================================================
   Toggle

   A switch for settings that take effect immediately. Uses `role="switch"` on
   a real button - the correct semantic for an instant on/off, as distinct from
   a checkbox, which implies a value being submitted with a form.
   ========================================================================= */

export interface ToggleProps {
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
  description?: ReactNode
  disabled?: boolean
  className?: string
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
  disabled = false,
  className,
}: ToggleProps) {
  const labelId = useId()
  const descriptionId = `${labelId}-description`
  const prefersReduced = useReducedMotion()

  return (
    <div className={cn('flex items-start justify-between gap-6', className)}>
      <span className="flex min-w-0 flex-col gap-1">
        <span id={labelId} className="text-[0.875rem] font-medium text-parchment">
          {label}
        </span>
        {description && (
          <span id={descriptionId} className="text-[0.8125rem] leading-relaxed text-parchment-mute">
            {description}
          </span>
        )}
      </span>

      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={labelId}
        aria-describedby={description ? descriptionId : undefined}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative mt-0.5 h-6 w-11 shrink-0 rounded-full border',
          'transition-[background-color,border-color] duration-[var(--duration-normal)] ease-standard',
          'focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-brass-500',
          checked
            ? 'border-brass-500/70 bg-ember-700'
            : 'border-brass-300/18 bg-abyss/60 hover:border-brass-300/32',
          disabled && 'cursor-not-allowed opacity-45',
        )}
      >
        <motion.span
          aria-hidden
          className={cn(
            'absolute top-1/2 block size-4 rounded-full shadow-soft',
            checked ? 'bg-parchment' : 'bg-parchment-faint',
          )}
          initial={false}
          animate={{ left: checked ? 24 : 4, y: '-50%' }}
          transition={
            prefersReduced
              ? { duration: 0 }
              : { type: 'spring', stiffness: 520, damping: 32 }
          }
        />
      </button>
    </div>
  )
}
