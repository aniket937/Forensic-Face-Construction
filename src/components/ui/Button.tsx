import { forwardRef } from 'react'
import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Check, TriangleAlert } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'
import type { MotionSafe } from '@/lib/types'
import { durations, easeStandard } from '@/lib/motion'

/* ============================================================================
   Button

   The single interactive control for the whole product. Every visual state
   the spec requires - hover, focus, pressed, loading, success, error - is
   modelled here so no screen re-implements them.
   ========================================================================= */

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'
export type ButtonSize = 'sm' | 'md' | 'lg'
export type ButtonStatus = 'idle' | 'loading' | 'success' | 'error'

const VARIANT: Record<ButtonVariant, string> = {
  /* Solid ember fill with a brass inner rim. The only "loud" surface we own. */
  primary: cn(
    'text-parchment',
    'bg-linear-165 from-ember-600 via-ember-700 to-ember-800',
    'shadow-soft ring-1 ring-brass-300/25 ring-inset',
    'hover:from-ember-500 hover:via-ember-600 hover:to-ember-700',
    'hover:shadow-glow-strong hover:ring-brass-300/40',
    'active:from-ember-700 active:via-ember-800 active:to-ember-900',
  ),
  /* Glass. Sits beside primary without competing with it. */
  secondary: cn(
    'surface-glass text-parchment',
    'shadow-soft',
    'hover:border-brass-300/28 hover:bg-parchment/[0.055]',
    'hover:shadow-lift',
    'active:bg-parchment/[0.02]',
  ),
  /* No chrome until touched. For tertiary actions and nav. */
  ghost: cn(
    'text-parchment-dim',
    'hover:text-parchment hover:bg-parchment/[0.055]',
    'active:bg-parchment/[0.025]',
  ),
  danger: cn(
    'text-parchment bg-alert/85 ring-1 ring-alert/40 ring-inset',
    'shadow-soft hover:bg-alert active:bg-alert/75',
  ),
}

const SIZE: Record<ButtonSize, string> = {
  sm: 'h-9 gap-1.5 px-3.5 text-[0.8125rem] rounded-xl',
  md: 'h-11 gap-2 px-5 text-sm rounded-2xl',
  lg: 'h-[3.25rem] gap-2.5 px-7 text-[0.9375rem] rounded-2xl',
}

const ICON_SIZE: Record<ButtonSize, number> = { sm: 15, md: 17, lg: 18 }

interface ButtonOwnProps {
  variant?: ButtonVariant
  size?: ButtonSize
  /**
   * Async lifecycle. `loading` blocks interaction; `success` and `error` swap
   * the leading icon and are expected to be reset by the caller on a timer.
   */
  status?: ButtonStatus
  /** Replaces the label while `status === 'loading'`. */
  loadingLabel?: string
  icon?: LucideIcon
  /** Trailing icon. Slides right on hover - the "go" affordance. */
  iconAfter?: LucideIcon
  fullWidth?: boolean
  children?: ReactNode
  className?: string
}

type NativeButtonProps = MotionSafe<Omit<ComponentPropsWithoutRef<'button'>, keyof ButtonOwnProps>>
type NativeAnchorProps = MotionSafe<Omit<ComponentPropsWithoutRef<'a'>, keyof ButtonOwnProps>>

type ButtonAsButton = ButtonOwnProps &
  NativeButtonProps & {
    to?: never
    href?: never
  }

type ButtonAsRoute = ButtonOwnProps &
  NativeAnchorProps & {
    /** Internal route. Renders a react-router `Link`. */
    to: string
    href?: never
  }

type ButtonAsAnchor = ButtonOwnProps &
  NativeAnchorProps & {
    /** External destination. Renders a plain anchor. */
    href: string
    to?: never
  }

export type ButtonProps = ButtonAsButton | ButtonAsRoute | ButtonAsAnchor

const BASE = cn(
  'group/btn relative isolate inline-flex select-none items-center justify-center',
  'overflow-hidden whitespace-nowrap font-medium tracking-[-0.01em]',
  'transition-[background-color,border-color,box-shadow,color,transform]',
  'duration-[var(--duration-normal)] ease-standard',
  'focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-brass-500',
  'disabled:pointer-events-none disabled:opacity-45',
  'aria-disabled:pointer-events-none aria-disabled:opacity-45',
)

export const Button = forwardRef<HTMLButtonElement & HTMLAnchorElement, ButtonProps>(
  function Button(
    {
      variant = 'primary',
      size = 'md',
      status = 'idle',
      loadingLabel,
      icon: Icon,
      iconAfter: IconAfter,
      fullWidth = false,
      children,
      className,
      ...rest
    },
    ref,
  ) {
    const prefersReduced = useReducedMotion()
    const busy = status === 'loading'
    const iconPx = ICON_SIZE[size]

    const StatusIcon = status === 'success' ? Check : status === 'error' ? TriangleAlert : Icon

    const classes = cn(
      BASE,
      VARIANT[variant],
      SIZE[size],
      fullWidth && 'w-full',
      busy && 'cursor-progress',
      status === 'success' && 'ring-1 ring-verified/50',
      status === 'error' && 'ring-1 ring-alert/60',
      className,
    )

    const content = (
      <>
        {/* Sheen: a slow diagonal highlight that sweeps across on hover. */}
        <span
          aria-hidden
          className={cn(
            'pointer-events-none absolute inset-0 -z-10 opacity-0',
            'bg-linear-105 from-transparent via-parchment/12 to-transparent',
            'translate-x-[-120%] transition-none',
            'group-hover/btn:translate-x-[120%] group-hover/btn:opacity-100',
            'group-hover/btn:transition-transform group-hover/btn:duration-700',
            'group-hover/btn:ease-standard',
          )}
        />

        {/* Loading shimmer replaces the sheen while the action is in flight. */}
        {busy && (
          <span
            aria-hidden
            className={cn(
              'pointer-events-none absolute inset-0 -z-10',
              'bg-linear-105 from-transparent via-parchment/10 to-transparent',
              'animate-shimmer',
            )}
          />
        )}

        <AnimatePresence mode="wait" initial={false}>
          {busy ? (
            <motion.span
              key="spinner"
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.6 }}
              transition={{ duration: durations.fast, ease: easeStandard }}
              className="flex shrink-0 items-center"
            >
              <PulseDots size={size} />
            </motion.span>
          ) : StatusIcon ? (
            <motion.span
              key={status === 'idle' ? 'icon' : status}
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.6 }}
              transition={{ duration: durations.fast, ease: easeStandard }}
              className={cn(
                'flex shrink-0 items-center',
                status === 'success' && 'text-verified',
                status === 'error' && 'text-alert',
              )}
            >
              <StatusIcon size={iconPx} strokeWidth={1.9} aria-hidden />
            </motion.span>
          ) : null}
        </AnimatePresence>

        {children != null && (
          <span className="min-w-0 truncate">
            {busy && loadingLabel ? loadingLabel : children}
          </span>
        )}

        {IconAfter && !busy && (
          <IconAfter
            size={iconPx}
            strokeWidth={1.9}
            aria-hidden
            className={cn(
              'shrink-0 transition-transform duration-[var(--duration-normal)]',
              'ease-standard group-hover/btn:translate-x-[3px]',
            )}
          />
        )}
      </>
    )

    /* Hover lift and press compression. Suppressed under reduced motion, where
       the colour and shadow transitions still communicate the same states. */
    const gestures = prefersReduced
      ? {}
      : {
          whileHover: { scale: 1.03, y: -1 },
          whileTap: { scale: 0.975, y: 0 },
          transition: { type: 'spring' as const, stiffness: 420, damping: 26 },
        }

    if ('to' in rest && rest.to !== undefined) {
      const { to, ...anchorRest } = rest
      return (
        <motion.span className={cn('inline-flex', fullWidth && 'w-full')} {...gestures}>
          <Link
            ref={ref}
            to={to}
            className={classes}
            aria-busy={busy || undefined}
            {...anchorRest}
          >
            {content}
          </Link>
        </motion.span>
      )
    }

    if ('href' in rest && rest.href !== undefined) {
      const { href, ...anchorRest } = rest
      return (
        <motion.span className={cn('inline-flex', fullWidth && 'w-full')} {...gestures}>
          <a
            ref={ref}
            href={href}
            className={classes}
            aria-busy={busy || undefined}
            {...anchorRest}
          >
            {content}
          </a>
        </motion.span>
      )
    }

    const { type = 'button', disabled, ...buttonRest } = rest as ButtonAsButton

    return (
      <motion.button
        ref={ref}
        type={type}
        className={classes}
        disabled={disabled || busy}
        aria-busy={busy || undefined}
        aria-live={status === 'success' || status === 'error' ? 'polite' : undefined}
        {...gestures}
        {...buttonRest}
      >
        {content}
      </motion.button>
    )
  },
)

/**
 * Three-dot pulse. Used instead of a rotating spinner per the design rules -
 * loading should read as a heartbeat, not a wait cursor.
 */
function PulseDots({ size }: { size: ButtonSize }) {
  const dot = size === 'sm' ? 'size-1' : 'size-1.5'
  return (
    <span className="flex items-center gap-1" role="presentation">
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className={cn(dot, 'rounded-full bg-current')}
          animate={{ opacity: [0.25, 1, 0.25], scale: [0.8, 1, 0.8] }}
          transition={{
            duration: 1.05,
            repeat: Infinity,
            ease: easeStandard,
            delay: i * 0.14,
          }}
        />
      ))}
    </span>
  )
}
