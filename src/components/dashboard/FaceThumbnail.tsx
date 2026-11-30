import { useState } from 'react'
import { cn } from '@/lib/cn'
import { FaceLattice } from '@/components/visual/FaceLattice'
import type { Reconstruction } from '@/session/types'

/* ============================================================================
   FaceThumbnail

   Renders the generated face preview portrait image when available, with
   a graceful fallback to the procedural landmark lattice.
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
  const [imgFailed, setImgFailed] = useState(false)

  const showImage = Boolean(record.imageUrl) && !imgFailed

  return (
    <div
      className={cn(
        'group relative shrink-0 overflow-hidden border border-brass-300/20 bg-ember-950/80 shadow-md',
        SIZE[size],
        className,
      )}
    >
      {/* Background illumination gradient */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_42%,rgb(125_81_51/0.38),transparent_72%)]" />

      {/* Grid overlay for forensic aesthetic */}
      <div
        aria-hidden
        className={cn(
          'pointer-events-none absolute inset-0 opacity-25 z-10',
          '[background-image:linear-gradient(to_right,rgb(230_199_165/0.08)_1px,transparent_1px),linear-gradient(to_bottom,rgb(230_199_165/0.08)_1px,transparent_1px)]',
          large ? '[background-size:22px_22px]' : '[background-size:11px_11px]',
        )}
      />

      {/* 1. Actual generated face image */}
      {showImage ? (
        <div className="relative h-full w-full overflow-hidden">
          <img
            src={record.imageUrl}
            alt={record.subject || 'Generated Forensic Face'}
            className={cn(
              'h-full w-full object-cover transition-transform duration-300',
              large ? 'group-hover:scale-102' : 'group-hover:scale-106',
            )}
            onError={() => setImgFailed(true)}
            loading="lazy"
          />

          {/* Asset ID badge if available */}
          {record.imageId && (
            <span
              className={cn(
                'absolute bottom-1.5 left-1.5 z-20 rounded bg-ember-950/85 font-mono text-[0.625rem] font-semibold tracking-wider text-brass-300 backdrop-blur-xs border border-brass-500/25',
                large ? 'px-2 py-0.5 text-xs' : 'px-1.5 py-0.2',
              )}
            >
              {record.imageId}
            </span>
          )}
        </div>
      ) : (
        /* 2. Fallback landmark lattice */
        <div className={cn('absolute inset-0 grid place-items-center', large ? 'p-8' : 'p-1.5')}>
          <FaceLattice
            seed={record.seed}
            animate={false}
            sweep={large}
            chrome={large}
            className="h-full w-auto"
          />
        </div>
      )}

      {/* Completeness bar - how much of the description the witness supplied. */}
      <div
        className="absolute inset-x-0 bottom-0 h-0.5 z-20 bg-abyss/80"
        role="img"
        aria-label={`Description completeness ${Math.round(record.completeness * 100)} per cent`}
      >
        <div
          className={cn(
            'h-full transition-all duration-500',
            record.completeness > 0.8
              ? 'bg-verified'
              : record.completeness > 0.6
                ? 'bg-caution'
                : 'bg-ember-600',
          )}
          style={{ width: `${Math.round(Math.min(1, Math.max(0.1, record.completeness)) * 100)}%` }}
        />
      </div>
    </div>
  )
}
