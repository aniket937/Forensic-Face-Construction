import { useCallback, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ListFilter, Plus } from 'lucide-react'
import { cn } from '@/lib/cn'
import { Button } from '@/components/ui/Button'
import { PageHeading } from '@/components/dashboard/PageHeading'
import { ReconstructionCollection } from '@/components/dashboard/ReconstructionCollection'
import { useCaseSession } from '@/session/caseStore'
import { STATUS_LABEL } from '@/session/types'
import type { ReconstructionStatus } from '@/session/types'
import { durations, easeEntrance } from '@/lib/motion'

/* ============================================================================
   GeneratedFacesPage

   Every reconstruction held in the session, filterable by state.

   The filter is a real segmented control over real records rather than a
   decorative toolbar: with three records it is barely needed, and with thirty
   it is the only way to find the two awaiting review.
   ========================================================================= */

type Filter = 'all' | ReconstructionStatus

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'draft', label: STATUS_LABEL.draft },
  { id: 'review', label: STATUS_LABEL.review },
  { id: 'finalised', label: STATUS_LABEL.finalised },
]

export default function GeneratedFacesPage() {
  const { reconstructions } = useCaseSession()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()

  const [filter, setFilter] = useState<Filter>('all')

  /* The command palette links to `?record=<id>`. Consume it once the dialog
     has opened so a refresh or a Back does not reopen the record. */
  const requestedRecord = searchParams.get('record')

  const clearRequestedRecord = useCallback(() => {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current)
        next.delete('record')
        return next
      },
      { replace: true },
    )
  }, [setSearchParams])

  const counts = useMemo(() => {
    const base: Record<Filter, number> = {
      all: reconstructions.length,
      draft: 0,
      review: 0,
      finalised: 0,
    }
    for (const record of reconstructions) base[record.status] += 1
    return base
  }, [reconstructions])

  const goToIntake = () => navigate('/dashboard/witness')

  /* Filtering happens here rather than inside the collection so the collection
     stays a pure presenter - the dashboard uses it with no filter at all. */
  const visible = useMemo(
    () =>
      filter === 'all'
        ? reconstructions
        : reconstructions.filter((record) => record.status === filter),
    [reconstructions, filter],
  )

  const hasRecords = reconstructions.length > 0

  return (
    <div className="mx-auto flex w-full max-w-[84rem] flex-col gap-9">
      <PageHeading
        eyebrow="Session records"
        title="Generated faces"
        lede="Every reconstruction produced during this shift. Records are held in the session only and are discarded when you sign out."
        aside={
          <Button icon={Plus} onClick={goToIntake}>
            New intake
          </Button>
        }
      />

      {hasRecords && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: durations.slow, ease: easeEntrance, delay: 0.3 }}
          className="flex flex-wrap items-center gap-3"
        >
          <span className="flex items-center gap-2 text-[0.6875rem] font-medium tracking-[0.14em] text-parchment-faint uppercase">
            <ListFilter size={13} strokeWidth={1.9} aria-hidden />
            Filter
          </span>

          <div
            role="tablist"
            aria-label="Filter reconstructions by state"
            className="flex flex-wrap gap-1 rounded-2xl border border-brass-300/10 bg-abyss/40 p-1"
          >
            {FILTERS.map((option) => {
              const active = filter === option.id

              return (
                <button
                  key={option.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(option.id)}
                  className={cn(
                    'relative rounded-xl px-3.5 py-1.5 text-[0.75rem] font-medium',
                    'transition-colors duration-[var(--duration-normal)]',
                    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass-500',
                    active ? 'text-parchment' : 'text-parchment-mute hover:text-parchment-dim',
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="face-filter-pill"
                      className="absolute inset-0 rounded-xl bg-ember-800/70 ring-1 ring-brass-300/14 ring-inset"
                      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                    />
                  )}

                  <span className="relative flex items-center gap-2">
                    {option.label}
                    <span
                      className={cn(
                        'tabular-nums',
                        active ? 'text-brass-400' : 'text-parchment-faint/70',
                      )}
                    >
                      {counts[option.id]}
                    </span>
                  </span>
                </button>
              )
            })}
          </div>
        </motion.div>
      )}

      {hasRecords && visible.length === 0 ? (
        <FilteredEmpty onClear={() => setFilter('all')} label={FILTERS.find((f) => f.id === filter)?.label ?? ''} />
      ) : (
        <ReconstructionCollection
          key={filter}
          records={visible}
          onStartIntake={goToIntake}
          openRecordId={requestedRecord}
          onOpenedRecord={clearRequestedRecord}
        />
      )}
    </div>
  )
}

/* -------------------------------------------------------------------------
   Distinct from the "no records at all" state: nothing matched a filter the
   officer applied, and the fix is to clear it, not to start an intake.
   ---------------------------------------------------------------------- */

function FilteredEmpty({ label, onClear }: { label: string; onClear: () => void }) {
  return (
    <div className="surface-glass flex flex-col items-center rounded-card px-6 py-16 text-center">
      <p className="text-[1.0625rem] font-light text-parchment">
        No reconstructions are marked “{label}”.
      </p>
      <p className="mt-2 max-w-sm text-[0.875rem] leading-relaxed text-parchment-mute">
        Records move between states as they are reviewed and attached to a case file.
      </p>
      <Button size="sm" variant="secondary" onClick={onClear} className="mt-6">
        Show all records
      </Button>
    </div>
  )
}
