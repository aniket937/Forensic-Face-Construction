import type { ComponentPropsWithoutRef } from 'react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'

/* ============================================================================
   StatusPill

   Small labelled chip. Used for system status, case states, and the hero's
   classification marker. Tones are deliberately desaturated so a row of
   pills never turns into a traffic light.
   ========================================================================= */

export type PillTone = 'neutral' | 'brass' | 'verified' | 'caution' | 'alert'

const TONE: Record<PillTone, string> = {
  neutral: 'border-brass-300/12 bg-parchment/[0.04] text-parchment-mute',
  brass: 'border-brass-500/28 bg-brass-500/[0.08] text-brass-300',
  verified: 'border-verified/30 bg-verified/[0.1] text-verified',
  caution: 'border-caution/30 bg-caution/[0.1] text-caution',
  alert: 'border-alert/35 bg-alert/[0.1] text-alert',
}

const DOT: Record<PillTone, string> = {
  neutral: 'bg-parchment-faint',
  brass: 'bg-brass-500',
  verified: 'bg-verified',
  caution: 'bg-caution',
  alert: 'bg-alert',
}

export interface StatusPillProps extends ComponentPropsWithoutRef<'span'> {
  tone?: PillTone
  icon?: LucideIcon
  /** Shows a slowly pulsing dot - for live/streaming states only. */
  pulse?: boolean
}

export function StatusPill({
  tone = 'neutral',
  icon: Icon,
  pulse = false,
  className,
  children,
  ...rest
}: StatusPillProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-2 rounded-full border px-3 py-1.5',
        'text-[0.6875rem] font-medium tracking-[0.12em] uppercase',
        'backdrop-blur-sm transition-colors duration-[var(--duration-normal)]',
        TONE[tone],
        className,
      )}
      {...rest}
    >
      {Icon ? (
        <Icon size={12} strokeWidth={2.1} aria-hidden />
      ) : pulse ? (
        <span className="relative flex size-1.5" aria-hidden>
          <span
            className={cn(
              'absolute inline-flex size-full animate-ping rounded-full opacity-60',
              DOT[tone],
            )}
          />
          <span className={cn('relative inline-flex size-1.5 rounded-full', DOT[tone])} />
        </span>
      ) : null}
      {children}
    </span>
  )
}
