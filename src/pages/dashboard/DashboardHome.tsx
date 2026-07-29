import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowUpRight, SlidersHorizontal } from 'lucide-react'
import { cn } from '@/lib/cn'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Reveal } from '@/components/ui/Reveal'
import { StatusPill } from '@/components/ui/StatusPill'
import { StatGrid } from '@/components/dashboard/StatGrid'
import { QuickActions } from '@/components/dashboard/QuickActions'
import { ReconstructionCollection } from '@/components/dashboard/ReconstructionCollection'
import { ActivityTimeline } from '@/components/dashboard/ActivityTimeline'
import { useAuth } from '@/session/authStore'
import { useCaseSession } from '@/session/caseStore'
import { useNow } from '@/hooks/useNow'
import { formatLongDate, greetingFor } from '@/lib/format'
import { durations, easeEntrance } from '@/lib/motion'

/* ============================================================================
   DashboardHome

   The shift overview. Ordered by what an officer arriving at the station
   actually needs: who they are and what the day looks like, then the figures,
   then the three things they came here to do, then what has happened.
   ========================================================================= */

export default function DashboardHome() {
  const { officer } = useAuth()
  const { reconstructions } = useCaseSession()
  const navigate = useNavigate()

  // The greeting only needs to be right to the nearest hour.
  const now = useNow(60_000)

  if (!officer) return null

  const goToIntake = () => navigate('/dashboard/witness')

  return (
    <div className="mx-auto flex w-full max-w-[84rem] flex-col gap-10 lg:gap-12">
      {/* ---- Greeting ---- */}
      <header>
        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: durations.normal, ease: easeEntrance }}
          className="text-[0.6875rem] font-medium tracking-[0.18em] text-brass-500 uppercase"
        >
          {formatLongDate(now)}
        </motion.p>

        <h1 className="mt-4 text-display-md font-light text-parchment">
          <span className="block overflow-hidden pb-[0.06em]">
            <motion.span
              className="block"
              initial={{ y: '106%' }}
              animate={{ y: '0%' }}
              transition={{ duration: 0.85, ease: easeEntrance, delay: 0.08 }}
            >
              {greetingFor(now)},
            </motion.span>
          </span>
          <span className="block overflow-hidden pb-[0.06em]">
            <motion.span
              className="block text-gradient-brass"
              initial={{ y: '106%' }}
              animate={{ y: '0%' }}
              transition={{ duration: 0.85, ease: easeEntrance, delay: 0.17 }}
            >
              {officer.rank} {officer.name}
            </motion.span>
          </span>
        </h1>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: durations.slow, ease: easeEntrance, delay: 0.38 }}
          className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-3"
        >
          <p className="measure text-[0.9375rem] leading-relaxed text-parchment-mute">
            {reconstructions.length === 0
              ? 'No reconstructions are open. Start an intake when your witness is ready.'
              : `You have ${reconstructions.length} reconstruction${reconstructions.length === 1 ? '' : 's'} open across the shift. ${officer.station}.`}
          </p>
        </motion.div>
      </header>

      {/* ---- Statistics ---- */}
      <section aria-labelledby="stats-heading">
        <h2 id="stats-heading" className="sr-only">
          Session statistics
        </h2>
        <StatGrid />
      </section>

      {/* ---- Quick actions ---- */}
      <section aria-labelledby="actions-heading">
        <SectionBar id="actions-heading" title="Quick actions" />
        <QuickActions />
      </section>

      {/* ---- Records and activity ---- */}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)] xl:gap-8">
        <section aria-labelledby="recent-heading">
          <SectionBar
            id="recent-heading"
            title="Recent generated faces"
            aside={
              reconstructions.length > 0 && (
                <Button
                  size="sm"
                  variant="ghost"
                  iconAfter={ArrowUpRight}
                  onClick={() => navigate('/dashboard/faces')}
                >
                  View all
                </Button>
              )
            }
          />

          <ReconstructionCollection
            limit={4}
            columns={2}
            onStartIntake={goToIntake}
          />
        </section>

        <div className="flex flex-col gap-6">
          <ActivityTimeline limit={6} />
          <SettingsShortcut />
        </div>
      </div>
    </div>
  )
}

/* -------------------------------------------------------------------------
   Section bar - heading plus optional trailing control, on one baseline.
   ---------------------------------------------------------------------- */

function SectionBar({
  id,
  title,
  aside,
}: {
  id: string
  title: string
  aside?: React.ReactNode
}) {
  return (
    <Reveal
      distance={14}
      className="mb-5 flex items-center justify-between gap-4 min-h-9"
    >
      <h2
        id={id}
        className="text-[0.6875rem] font-medium tracking-[0.16em] text-parchment-faint uppercase"
      >
        {title}
      </h2>
      {aside}
    </Reveal>
  )
}

/* -------------------------------------------------------------------------
   SettingsShortcut - the small card the brief asks for, kept genuinely
   useful by surfacing the two preferences most likely to be changed mid-shift.
   ---------------------------------------------------------------------- */

function SettingsShortcut() {
  const navigate = useNavigate()

  return (
    <Card interactive spotlight padding="none" className="p-6">
      <div className="flex items-start gap-4">
        <span
          aria-hidden
          className={cn(
            'grid size-10 shrink-0 place-items-center rounded-xl',
            'bg-ember-800/40 text-brass-500 ring-1 ring-brass-300/12 ring-inset',
            'transition-colors duration-[var(--duration-slow)] ease-standard',
            'group-hover/card:bg-ember-700/50 group-hover/card:text-brass-300',
          )}
        >
          <SlidersHorizontal size={17} strokeWidth={1.7} />
        </span>

        <div className="min-w-0">
          <h2 className="text-[0.9375rem] font-medium text-parchment">Settings</h2>
          <p className="mt-1.5 text-[0.8125rem] leading-relaxed text-parchment-mute">
            Sidebar behaviour, clock precision and motion - plus what this build does
            with your data.
          </p>
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between gap-3">
        <StatusPill tone="neutral">Session scoped</StatusPill>

        <Button
          size="sm"
          variant="secondary"
          iconAfter={ArrowUpRight}
          onClick={() => navigate('/dashboard/settings')}
        >
          Open settings
        </Button>
      </div>
    </Card>
  )
}
