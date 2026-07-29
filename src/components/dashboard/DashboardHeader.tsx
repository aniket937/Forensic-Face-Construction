import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  Bell,
  CalendarDays,
  ChevronsUpDown,
  LogOut,
  Menu,
  Search,
  Settings,
  User,
} from 'lucide-react'
import { cn } from '@/lib/cn'
import { Popover, MenuItem, MenuSeparator } from '@/components/ui/Popover'
import { StatusPill } from '@/components/ui/StatusPill'
import { OfficerAvatar } from './OfficerAvatar'
import { useAuth } from '@/session/authStore'
import { useCaseSession } from '@/session/caseStore'
import { usePreferences } from '@/session/preferencesStore'
import { useNow } from '@/hooks/useNow'
import { formatLongDate, formatRelative, formatTime, formatTimeWithSeconds, shiftFor } from '@/lib/format'
import { APP_BUILD } from '@/content/landing'
import { durations, easeEntrance } from '@/lib/motion'

/* ============================================================================
   DashboardHeader

   Sticky glass bar: date and duty clock on the left, then search, session
   notices, and the officer menu.

   The clock ticks at the resolution the officer asked for - a seconds display
   re-renders sixty times more often, so it is opt-in from Settings rather than
   always on.
   ========================================================================= */

export interface DashboardHeaderProps {
  onOpenDrawer: () => void
  onOpenSearch: () => void
  onRequestSignOut: () => void
}

export function DashboardHeader({
  onOpenDrawer,
  onOpenSearch,
  onRequestSignOut,
}: DashboardHeaderProps) {
  const { officer } = useAuth()
  const { preferences } = usePreferences()
  const navigate = useNavigate()

  const now = useNow(preferences.showSeconds ? 1000 : 30_000)

  if (!officer) return null

  return (
    <motion.header
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: durations.slow, ease: easeEntrance }}
      className="sticky top-0 z-30 px-3 pt-3"
    >
      <div
        className={cn(
          'surface-glass-solid flex h-16 items-center gap-3 rounded-card px-3 sm:px-5',
          'shadow-soft',
        )}
      >
        {/* Drawer trigger - mobile and tablet only. */}
        <button
          type="button"
          onClick={onOpenDrawer}
          aria-label="Open navigation"
          className={cn(
            'grid size-10 shrink-0 place-items-center rounded-xl text-parchment-mute lg:hidden',
            'transition-colors duration-[var(--duration-fast)]',
            'hover:bg-parchment/[0.06] hover:text-parchment',
            'focus-visible:outline-2 focus-visible:outline-brass-500',
          )}
        >
          <Menu size={19} strokeWidth={1.8} aria-hidden />
        </button>

        {/* ---- Date and duty clock ---- */}
        <div className="flex min-w-0 items-center gap-3">
          <span
            aria-hidden
            className="hidden size-9 shrink-0 place-items-center rounded-xl bg-ember-800/40 text-brass-500 ring-1 ring-brass-300/12 ring-inset sm:grid"
          >
            <CalendarDays size={17} strokeWidth={1.7} />
          </span>

          <div className="flex min-w-0 flex-col leading-tight">
            <span className="truncate text-[0.8125rem] font-medium text-parchment">
              {formatLongDate(now)}
            </span>
            <span className="flex items-center gap-2 text-[0.6875rem] text-parchment-faint">
              <time
                dateTime={now.toISOString()}
                className="font-mono tabular-nums tracking-[0.06em]"
              >
                {preferences.showSeconds ? formatTimeWithSeconds(now) : formatTime(now)}
              </time>
              <span aria-hidden className="size-1 rounded-full bg-parchment-faint/40" />
              <span className="truncate">{shiftFor(now)}</span>
            </span>
          </div>
        </div>

        <div className="flex-1" />

        <StatusPill tone="neutral" className="hidden xl:inline-flex">
          {APP_BUILD}
        </StatusPill>

        {/* ---- Search ---- */}
        <button
          type="button"
          onClick={onOpenSearch}
          className={cn(
            'group/search hidden items-center gap-2.5 rounded-xl border border-brass-300/12',
            'bg-abyss/40 py-2 pr-2 pl-3 text-[0.8125rem] text-parchment-faint md:flex',
            'transition-colors duration-[var(--duration-normal)]',
            'hover:border-brass-300/24 hover:text-parchment-mute',
            'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass-500',
          )}
        >
          <Search size={15} strokeWidth={1.8} aria-hidden />
          <span className="pr-6">Search the portal</span>
          <kbd className="rounded-md border border-brass-300/12 bg-parchment/[0.05] px-1.5 py-0.5 font-mono text-[0.625rem] text-parchment-faint">
            Ctrl K
          </kbd>
        </button>

        <button
          type="button"
          onClick={onOpenSearch}
          aria-label="Search the portal"
          className={cn(
            'grid size-10 shrink-0 place-items-center rounded-xl text-parchment-mute md:hidden',
            'transition-colors duration-[var(--duration-fast)]',
            'hover:bg-parchment/[0.06] hover:text-parchment',
            'focus-visible:outline-2 focus-visible:outline-brass-500',
          )}
        >
          <Search size={18} strokeWidth={1.8} aria-hidden />
        </button>

        <NotificationsMenu />

        {/* ---- Officer menu ---- */}
        <Popover
          label="Officer menu"
          trigger={(props) => (
            <button
              type="button"
              {...props}
              className={cn(
                'flex items-center gap-2.5 rounded-2xl py-1.5 pr-2 pl-1.5',
                'transition-colors duration-[var(--duration-normal)]',
                'hover:bg-parchment/[0.06]',
                'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass-500',
              )}
            >
              <OfficerAvatar officer={officer} size="md" />

              <span className="hidden min-w-0 flex-col text-left leading-tight sm:flex">
                <span className="truncate text-[0.8125rem] font-medium text-parchment">
                  {officer.rank} {officer.name}
                </span>
                <span className="truncate font-mono text-[0.625rem] tracking-[0.08em] text-parchment-faint">
                  {officer.badgeId}
                </span>
              </span>

              <ChevronsUpDown
                size={14}
                strokeWidth={1.9}
                aria-hidden
                className="hidden shrink-0 text-parchment-faint sm:block"
              />
            </button>
          )}
          panelClassName="w-64"
        >
          <div className="flex items-center gap-3 px-4 py-4">
            <OfficerAvatar officer={officer} size="lg" />
            <div className="min-w-0">
              <p className="truncate text-[0.875rem] font-medium text-parchment">
                {officer.name}
              </p>
              <p className="truncate text-[0.75rem] text-parchment-mute">{officer.rank}</p>
              <p className="mt-1 truncate text-[0.6875rem] text-parchment-faint">
                {officer.station}
              </p>
            </div>
          </div>

          <MenuSeparator />

          <div className="py-1">
            <MenuItem icon={User} onClick={() => navigate('/dashboard/settings')}>
              Profile
            </MenuItem>
            <MenuItem icon={Settings} onClick={() => navigate('/dashboard/settings')}>
              Settings
            </MenuItem>
          </div>

          <MenuSeparator />

          <div className="py-1">
            <MenuItem icon={LogOut} tone="danger" onClick={onRequestSignOut}>
              Logout
            </MenuItem>
          </div>
        </Popover>
      </div>
    </motion.header>
  )
}

/* -------------------------------------------------------------------------
   NotificationsMenu

   Surfaces the duty log's most recent entries. Real session events, not an
   invented notification feed.
   ---------------------------------------------------------------------- */

function NotificationsMenu() {
  const { activity } = useCaseSession()
  const recent = activity.slice(0, 5)

  /* Anything needing the officer's attention. Drives the unread dot. */
  const pending = activity.filter((event) => event.kind === 'revision').length

  return (
    <Popover
      label="Session notices"
      trigger={(props) => (
        <button
          type="button"
          {...props}
          aria-label={
            pending > 0 ? `Session notices, ${pending} needing attention` : 'Session notices'
          }
          className={cn(
            'relative grid size-10 shrink-0 place-items-center rounded-xl text-parchment-mute',
            'transition-colors duration-[var(--duration-fast)]',
            'hover:bg-parchment/[0.06] hover:text-parchment',
            'focus-visible:outline-2 focus-visible:outline-brass-500',
          )}
        >
          <Bell size={18} strokeWidth={1.8} aria-hidden />

          {pending > 0 && (
            <span aria-hidden className="absolute top-2 right-2.5 flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-caution opacity-60" />
              <span className="relative inline-flex size-2 rounded-full bg-caution" />
            </span>
          )}
        </button>
      )}
      panelClassName="w-[19rem]"
    >
      <div className="px-4 py-3.5">
        <p className="text-[0.75rem] font-medium tracking-[0.08em] text-parchment-mute uppercase">
          Session notices
        </p>
      </div>

      <MenuSeparator />

      {recent.length === 0 ? (
        <p className="px-4 py-6 text-center text-[0.8125rem] text-parchment-faint">
          Nothing logged yet this session.
        </p>
      ) : (
        <ul className="max-h-72 overflow-y-auto py-1">
          {recent.map((event) => (
            <li key={event.id} className="px-4 py-2.5">
              <p className="text-[0.8125rem] leading-snug text-parchment-dim">{event.title}</p>
              {event.detail && (
                <p className="mt-0.5 truncate text-[0.75rem] text-parchment-faint">
                  {event.detail}
                </p>
              )}
              <p className="mt-1 text-[0.6875rem] text-parchment-faint/70">
                {formatRelative(event.at)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </Popover>
  )
}
