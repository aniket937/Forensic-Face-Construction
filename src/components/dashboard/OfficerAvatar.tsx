import { cn } from '@/lib/cn'
import type { Officer } from '@/session/types'

/* ============================================================================
   OfficerAvatar

   A monogram plate, not a photograph. Personnel photographs are the kind of
   thing a real deployment would gate behind its own permission, and a stock
   portrait standing in for a serving officer would be worse than none.
   ========================================================================= */

const SIZE = {
  sm: 'size-8 text-[0.6875rem]',
  md: 'size-10 text-[0.8125rem]',
  lg: 'size-14 text-[1rem]',
} as const

export interface OfficerAvatarProps {
  officer: Officer
  size?: keyof typeof SIZE
  className?: string
}

export function OfficerAvatar({ officer, size = 'md', className }: OfficerAvatarProps) {
  return (
    <span
      aria-hidden
      className={cn(
        'grid shrink-0 place-items-center rounded-full font-semibold tracking-[0.02em]',
        'bg-linear-165 from-ember-600 to-ember-800 text-brass-300',
        'ring-1 ring-brass-300/20 ring-inset',
        SIZE[size],
        className,
      )}
    >
      {officer.initials}
    </span>
  )
}
