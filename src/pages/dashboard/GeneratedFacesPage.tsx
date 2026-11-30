import { useCallback, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ListFilter, Search, Sparkles, X } from 'lucide-react'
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

   Dedicated gallery of all forensic reconstructions and matched faces.
   Filterable by status and searchable by traits, prompt terms, or case ID.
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
  const [searchQuery, setSearchQuery] = useState('')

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

  const visible = useMemo(() => {
    let list = reconstructions

    if (filter !== 'all') {
      list = list.filter((record) => record.status === filter)
    }

    const q = searchQuery.trim().toLowerCase()
    if (q) {
      list = list.filter((record) => {
        const matchSubject = record.subject?.toLowerCase().includes(q)
        const matchCase = record.caseRef?.toLowerCase().includes(q)
        const matchCaseId = record.caseId?.toLowerCase().includes(q)
        const matchDesc = record.description?.toLowerCase().includes(q)
        const matchImageId = record.imageId?.toLowerCase().includes(q)
        const matchWitness = record.witness?.toLowerCase().includes(q)
        const matchSummary = record.summary?.some((s) => s.toLowerCase().includes(q))
        return (
          matchSubject ||
          matchCase ||
          matchCaseId ||
          matchDesc ||
          matchImageId ||
          matchWitness ||
          matchSummary
        )
      })
    }

    return list
  }, [reconstructions, filter, searchQuery])

  const hasRecords = reconstructions.length > 0

  return (
    <div className="mx-auto flex w-full max-w-[84rem] flex-col gap-9">
      <PageHeading
        eyebrow="Forensic Investigation Records"
        title="Recent Generated Faces"
        lede="Comprehensive gallery of all facial composites and reconstructions produced across witness interviews and case files. Each portrait is matched against the reference library and linked to persistent database records."
        aside={
          <Button icon={Sparkles} onClick={goToIntake} variant="primary">
            New Face Reconstruction
          </Button>
        }
      />

      {hasRecords && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: durations.slow, ease: easeEntrance, delay: 0.2 }}
          className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
        >
          {/* Status filters */}
          <div className="flex flex-wrap items-center gap-3">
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
                      'relative rounded-xl px-3.5 py-1.5 text-[0.75rem] font-medium cursor-pointer',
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
          </div>

          {/* Search Bar */}
          <div className="relative w-full sm:w-72">
            <Search
              size={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-parchment-faint"
            />
            <input
              type="text"
              placeholder="Search portrait, trait, or ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={cn(
                'w-full rounded-xl border border-brass-300/15 bg-ember-950/60 py-1.5 pl-9 pr-8 text-xs text-parchment',
                'placeholder:text-parchment-faint/60 focus:border-brass-400 focus:outline-none focus:ring-1 focus:ring-brass-400/50',
              )}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-parchment-faint hover:text-parchment cursor-pointer"
              >
                <X size={13} />
              </button>
            )}
          </div>
        </motion.div>
      )}

      {hasRecords && visible.length === 0 ? (
        <FilteredEmpty
          onClear={() => {
            setFilter('all')
            setSearchQuery('')
          }}
          label={
            searchQuery
              ? `matching "${searchQuery}"`
              : FILTERS.find((f) => f.id === filter)?.label ?? ''
          }
        />
      ) : (
        <ReconstructionCollection
          key={`${filter}-${searchQuery}`}
          records={visible}
          onStartIntake={goToIntake}
          openRecordId={requestedRecord}
          onOpenedRecord={clearRequestedRecord}
        />
      )}
    </div>
  )
}

function FilteredEmpty({ label, onClear }: { label: string; onClear: () => void }) {
  return (
    <div className="surface-glass flex flex-col items-center rounded-card px-6 py-16 text-center">
      <p className="text-[1.0625rem] font-light text-parchment">
        No reconstructions found {label}.
      </p>
      <p className="mt-2 max-w-sm text-[0.875rem] leading-relaxed text-parchment-mute">
        Try adjusting your search criteria or clearing filters to display all registered faces.
      </p>
      <Button variant="ghost" onClick={onClear} className="mt-6">
        Clear filter and search
      </Button>
    </div>
  )
}
