import { useEffect, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Check, Eye, Plus, ScanFace, Trash2 } from 'lucide-react'
import { cn } from '@/lib/cn'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { EmptyState } from '@/components/ui/EmptyState'
import { StatusPill } from '@/components/ui/StatusPill'
import type { PillTone } from '@/components/ui/StatusPill'
import { RevealGroup } from '@/components/ui/Reveal'
import { FaceThumbnail } from './FaceThumbnail'
import { useCaseSession } from '@/session/caseStore'
import { STATUS_LABEL } from '@/session/types'
import type { Reconstruction, ReconstructionStatus } from '@/session/types'
import { formatRelative, formatTime } from '@/lib/format'
import { easeExit, durations, easeEntrance, revealChild } from '@/lib/motion'

/* ============================================================================
   ReconstructionCollection

   The record grid, its empty state, and the two dialogs that act on a record.

   Shared by the dashboard's recent strip and the Generated Faces page - the
   dashboard simply passes a `limit`. Two surfaces, one component, so a change
   to how a record is presented can never apply in only one of them.
   ========================================================================= */

const STATUS_TONE: Record<ReconstructionStatus, PillTone> = {
  draft: 'neutral',
  review: 'caution',
  finalised: 'verified',
}

export interface ReconstructionCollectionProps {
  /**
   * Records to present. Defaults to the whole session - pass a subset when the
   * caller has already filtered, so this component stays a pure presenter.
   */
  records?: Reconstruction[]
  /** Cap the number shown. Omit to show everything. */
  limit?: number
  /** Where the empty state's primary action leads. */
  onStartIntake: () => void
  /**
   * Opens this record's detail on mount. Used when the command palette links
   * straight to a reconstruction - the link has to land on the record, not
   * merely on the page that contains it.
   */
  openRecordId?: string | null
  /** Called once `openRecordId` has been consumed, so the caller can clear it. */
  onOpenedRecord?: () => void
  columns?: 2 | 3
  className?: string
}

export function ReconstructionCollection({
  records,
  limit,
  onStartIntake,
  openRecordId,
  onOpenedRecord,
  columns = 3,
  className,
}: ReconstructionCollectionProps) {
  const { reconstructions, removeReconstruction, markReviewed } = useCaseSession()

  const [viewing, setViewing] = useState<Reconstruction | null>(null)
  const [deleting, setDeleting] = useState<Reconstruction | null>(null)

  /* Deep link into a record. Runs whenever the requested id changes, so
     choosing a second record from the palette reopens the dialog. */
  useEffect(() => {
    if (!openRecordId) return

    const target = reconstructions.find((record) => record.id === openRecordId)
    if (target) setViewing(target)

    // Consume the request either way - a stale id should not keep retrying.
    onOpenedRecord?.()
  }, [openRecordId, reconstructions, onOpenedRecord])

  const source = records ?? reconstructions
  const visible = limit ? source.slice(0, limit) : source

  if (source.length === 0) {
    return (
      <Card tone="glass" padding="none" className={className}>
        <EmptyState
          icon={ScanFace}
          title="No reconstructed faces available yet"
          description="Reconstructions appear here as soon as a witness account has been captured and processed. Nothing has been generated in this session."
          action={
            <Button size="md" icon={Plus} onClick={onStartIntake}>
              Generate first face
            </Button>
          }
        />
      </Card>
    )
  }

  return (
    <>
      <RevealGroup
        stagger={0.07}
        className={cn(
          'grid gap-4 sm:grid-cols-2',
          columns === 3 ? 'xl:grid-cols-3' : '',
          className,
        )}
      >
        {/* One motion element per record, as `AnimatePresence`'s direct child:
            `popLayout` pulls the removed card out of flow so its neighbours
            can slide up, and that only works when the element it is animating
            is the one it is tracking. */}
        <AnimatePresence mode="popLayout">
          {visible.map((record) => (
            <motion.div
              key={record.id}
              layout
              variants={revealChild}
              exit={{
                opacity: 0,
                scale: 0.95,
                transition: { duration: 0.24, ease: easeExit },
              }}
              transition={{ type: 'spring', stiffness: 280, damping: 30 }}
              className="h-full"
            >
              <ReconstructionCard
                record={record}
                onView={() => setViewing(record)}
                onDelete={() => setDeleting(record)}
              />
            </motion.div>
          ))}
        </AnimatePresence>
      </RevealGroup>

      {/* ---- View ---- */}
      <Dialog
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        title={viewing?.subject ?? 'Reconstruction'}
        description={viewing ? `${viewing.caseRef} · ${viewing.witness}` : undefined}
        size="lg"
        footer={
          viewing && (
            <>
              <Button variant="ghost" onClick={() => setViewing(null)}>
                Close
              </Button>
              {viewing.status !== 'finalised' && (
                <Button
                  icon={Check}
                  onClick={() => {
                    markReviewed(viewing.id)
                    setViewing(null)
                  }}
                >
                  Finalise and attach
                </Button>
              )}
            </>
          )
        }
      >
        {viewing && <RecordDetail record={viewing} />}
      </Dialog>

      {/* ---- Delete ---- */}
      <Dialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Remove this reconstruction?"
        description={
          deleting
            ? `${deleting.subject} · ${deleting.caseRef}`
            : undefined
        }
        footer={
          deleting && (
            <>
              <Button variant="secondary" onClick={() => setDeleting(null)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                icon={Trash2}
                onClick={() => {
                  removeReconstruction(deleting.id)
                  setDeleting(null)
                }}
              >
                Remove reconstruction
              </Button>
            </>
          )
        }
      >
        <p>
          The reconstruction and its landmark data will be discarded from this session.
          The removal is written to the duty log against your badge number.
        </p>
        <p className="mt-4">
          This cannot be undone from the portal - the record would have to be rebuilt
          from the witness account.
        </p>
      </Dialog>
    </>
  )
}

/* -------------------------------------------------------------------------
   Card
   ---------------------------------------------------------------------- */

function ReconstructionCard({
  record,
  onView,
  onDelete,
}: {
  record: Reconstruction
  onView: () => void
  onDelete: () => void
}) {
  return (
    <Card interactive spotlight padding="none" className="flex h-full flex-col p-5">
      <div className="flex gap-4">
        <FaceThumbnail record={record} size="md" />

        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-start justify-between gap-2">
            <p className="font-mono text-[0.6875rem] tracking-[0.08em] text-brass-500">
              {record.caseRef}
            </p>
            <StatusPill tone={STATUS_TONE[record.status]}>
              {STATUS_LABEL[record.status]}
            </StatusPill>
          </div>

          <h3 className="mt-2 text-[0.9375rem] leading-snug font-medium text-parchment">
            {record.subject}
          </h3>

          <p className="mt-1.5 truncate text-[0.75rem] text-parchment-mute">
            {record.witness}
          </p>

          <p className="mt-auto pt-3 text-[0.6875rem] text-parchment-faint">
            <time dateTime={new Date(record.createdAt).toISOString()}>
              {formatTime(record.createdAt)}
            </time>
            {' · '}
            {formatRelative(record.createdAt)}
          </p>
        </div>
      </div>

      <div className="mt-5 flex gap-2">
        <Button size="sm" variant="secondary" icon={Eye} onClick={onView} className="flex-1">
          View
        </Button>

        <Button
          size="sm"
          variant="ghost"
          icon={Trash2}
          onClick={onDelete}
          aria-label={`Remove reconstruction for ${record.caseRef}`}
          className="text-parchment-faint hover:bg-alert/10 hover:text-alert"
        />
      </div>
    </Card>
  )
}

/* -------------------------------------------------------------------------
   Detail body
   ---------------------------------------------------------------------- */

function RecordDetail({ record }: { record: Reconstruction }) {
  const prefersReduced = useReducedMotion()

  return (
    <div className="grid gap-6 sm:grid-cols-[minmax(0,15rem)_1fr]">
      <motion.div
        initial={prefersReduced ? false : { opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: durations.slow, ease: easeEntrance }}
      >
        <FaceThumbnail record={record} size="lg" />
      </motion.div>

      <dl className="flex flex-col gap-4">
        <DetailRow term="Case reference" detail={record.caseRef} mono />
        {record.caseTitle && <DetailRow term="Investigation" detail={record.caseTitle} />}
        {record.caseId && <DetailRow term="Case ID" detail={record.caseId} mono />}
        <DetailRow term="Status" detail={STATUS_LABEL[record.status]} />
        <DetailRow term="Witness" detail={record.witness} />
        <DetailRow
          term="Generated"
          detail={`${formatTime(record.createdAt)} · ${formatRelative(record.createdAt)}`}
        />

        {record.summary && record.summary.length > 0 && (
          <div>
            <dt className="text-[0.625rem] font-medium tracking-[0.14em] text-parchment-faint uppercase">
              Resolved attributes
            </dt>
            <dd className="mt-2 flex flex-wrap gap-1.5">
              {record.summary.map((line) => (
                <span
                  key={line}
                  className={cn(
                    'rounded-lg border border-brass-300/12 bg-parchment/[0.04]',
                    'px-2.5 py-1 text-[0.75rem] text-parchment-dim',
                  )}
                >
                  {line}
                </span>
              ))}
            </dd>
          </div>
        )}

        <div>
          <dt className="text-[0.625rem] font-medium tracking-[0.14em] text-parchment-faint uppercase">
            Description completeness
          </dt>
          <dd className="mt-2 flex items-center gap-3">
            <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-abyss/60">
              <motion.div
                className={cn(
                  'h-full rounded-full',
                  record.completeness > 0.8 ? 'bg-verified' : 'bg-caution',
                )}
                initial={prefersReduced ? false : { width: 0 }}
                animate={{ width: `${Math.round(record.completeness * 100)}%` }}
                transition={{ duration: 0.8, ease: easeEntrance, delay: 0.15 }}
              />
            </div>
            <span className="shrink-0 text-[0.8125rem] text-parchment-dim tabular-nums">
              {Math.round(record.completeness * 100)}%
            </span>
          </dd>
          <p className="mt-2 text-[0.75rem] leading-relaxed text-parchment-faint">
            The share of the landmark set the witness was able to describe. Lower
            figures mean more of the likeness is inferred rather than reported.
          </p>
        </div>
      </dl>
    </div>
  )
}

function DetailRow({
  term,
  detail,
  mono = false,
}: {
  term: string
  detail: string
  mono?: boolean
}) {
  return (
    <div>
      <dt className="text-[0.625rem] font-medium tracking-[0.14em] text-parchment-faint uppercase">
        {term}
      </dt>
      <dd
        className={cn(
          'mt-1 text-[0.875rem] text-parchment-dim',
          mono && 'font-mono tracking-[0.04em] text-brass-500',
        )}
      >
        {detail}
      </dd>
    </div>
  )
}
