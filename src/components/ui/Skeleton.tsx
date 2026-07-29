import type { ComponentPropsWithoutRef } from 'react'
import { cn } from '@/lib/cn'

/* ============================================================================
   Skeleton

   A warm shimmering placeholder. Per the design rules, loading states are
   never a bare spinner - a skeleton preserves layout and reads as "the data
   is arriving" rather than "the app is stuck".
   ========================================================================= */

export interface SkeletonProps extends ComponentPropsWithoutRef<'div'> {
  shape?: 'line' | 'block' | 'circle'
}

export function Skeleton({ shape = 'line', className, ...rest }: SkeletonProps) {
  return (
    <div
      role="presentation"
      className={cn(
        'relative overflow-hidden bg-parchment/[0.045]',
        shape === 'line' && 'h-3 rounded-full',
        shape === 'block' && 'rounded-card',
        shape === 'circle' && 'aspect-square rounded-full',
        className,
      )}
      {...rest}
    >
      <span
        aria-hidden
        className={cn(
          'absolute inset-0 animate-shimmer',
          'bg-linear-105 from-transparent via-parchment/[0.07] to-transparent',
        )}
      />
    </div>
  )
}

/** Convenience: a paragraph-shaped run of skeleton lines with ragged ends. */
export function SkeletonText({
  lines = 3,
  className,
}: {
  lines?: number
  className?: string
}) {
  const widths = ['w-full', 'w-[92%]', 'w-[76%]', 'w-[85%]', 'w-[64%]']
  return (
    <div className={cn('flex flex-col gap-2.5', className)} aria-hidden>
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} className={cn('h-2.5', widths[i % widths.length])} />
      ))}
    </div>
  )
}
