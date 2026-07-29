import { cn } from '@/lib/cn'
import { FaceLattice } from '@/components/visual/FaceLattice'
import type { Reconstruction } from '@/session/types'

/* ============================================================================
   FaceThumbnail

   The record's likeness, rendered as its landmark lattice.

   No AI model exists in this build, so there is no photographic output to
   show. Rather than a grey rectangle labelled "placeholder", the thumbnail
   renders the data the system actually holds - the landmark topology - seeded
   from the record so each one is visibly a different face and stays the same
   face on every render.
   ========================================================================= */

const SIZE = {
  sm: 'size-16 rounded-xl',
  md: 'size-24 rounded-2xl',
  lg: 'aspect-square w-full rounded-panel',
} as const

export interface FaceThumbnailProps {
  record: Reconstruction
  size?: keyof typeof SIZE
  className?: string
}

export function FaceThumbnail({ record, size = 'md', className }: FaceThumbnailProps) {
  const large = size === 'lg'

  return (
    <div
      className={cn(
        'relative shrink-0 overflow-hidden border border-brass-300/12 bg-abyss/55',
        SIZE[size],
        className,
      )}
    >
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_42%,rgb(125_81_51/0.34),transparent_72%)]" />

      <div
        aria-hidden
        className={cn(
          'absolute inset-0 opacity-40',
          '[background-image:linear-gradient(to_right,rgb(230_199_165/0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgb(230_199_165/0.06)_1px,transparent_1px)]',
          large ? '[background-size:22px_22px]' : '[background-size:11px_11px]',
        )}
      />

      <div className={cn('absolute inset-0 grid place-items-center', large ? 'p-8' : 'p-1.5')}>
        <FaceLattice
          seed={record.seed}
          animate={false}
          sweep={large}
          chrome={large}
          className="h-full w-auto"
        />
      </div>

      {/* Completeness bar - how much of the description the witness supplied. */}
      <div
        className="absolute inset-x-0 bottom-0 h-0.5 bg-abyss/70"
        role="img"
        aria-label={`Description completeness ${Math.round(record.completeness * 100)} per cent`}
      >
        <div
          className={cn(
            'h-full',
            record.completeness > 0.8
              ? 'bg-verified'
              : record.completeness > 0.6
                ? 'bg-caution'
                : 'bg-ember-600',
          )}
          style={{ width: `${Math.round(record.completeness * 100)}%` }}
        />
      </div>
    </div>
  )
}
