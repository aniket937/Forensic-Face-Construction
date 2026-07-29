import { useEffect } from 'react'
import { NavLink } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { LogOut, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react'
import { cn } from '@/lib/cn'
import { Wordmark, Emblem } from '@/components/brand/Emblem'
import { NAV_ITEMS } from '@/content/dashboard'
import type { NavItem } from '@/content/dashboard'
import { APP_VERSION } from '@/content/landing'
import { usePreferences } from '@/session/preferencesStore'
import { RAIL_WIDTH, RAIL_WIDTH_COLLAPSED } from './sidebarMetrics'
import { durations, easeEntrance, easeExit } from '@/lib/motion'

/* ============================================================================
   Sidebar

   One navigation model, two presentations:

     desktop  - a fixed glass rail that collapses to icons
     mobile   - the same list inside a drawer

   Both render `SidebarNav`, so a destination can never appear in one and not
   the other.
   ========================================================================= */

export interface SidebarProps {
  /** Mobile drawer visibility. Ignored on desktop. */
  drawerOpen: boolean
  onDrawerClose: () => void
  onRequestSignOut: () => void
}

export function Sidebar({ drawerOpen, onDrawerClose, onRequestSignOut }: SidebarProps) {
  return (
    <>
      <DesktopRail onRequestSignOut={onRequestSignOut} />
      <MobileDrawer
        open={drawerOpen}
        onClose={onDrawerClose}
        onRequestSignOut={onRequestSignOut}
      />
    </>
  )
}

/* -------------------------------------------------------------------------
   Desktop rail
   ---------------------------------------------------------------------- */

function DesktopRail({ onRequestSignOut }: { onRequestSignOut: () => void }) {
  const { preferences, setPreference } = usePreferences()
  const collapsed = preferences.sidebarCollapsed

  return (
    <motion.aside
      aria-label="Portal navigation"
      /* Slides in on mount; afterwards the same values only animate width as
         the rail collapses. */
      initial={{ x: -28, opacity: 0, width: collapsed ? RAIL_WIDTH_COLLAPSED : RAIL_WIDTH }}
      animate={{ x: 0, opacity: 1, width: collapsed ? RAIL_WIDTH_COLLAPSED : RAIL_WIDTH }}
      transition={{ type: 'spring', stiffness: 260, damping: 30 }}
      className={cn(
        'fixed inset-y-0 left-0 z-40 hidden lg:flex',
        'flex-col p-3',
      )}
    >
      <div
        className={cn(
          'surface-glass-solid flex h-full flex-col overflow-hidden',
          'rounded-panel shadow-lift',
        )}
      >
        {/* ---- Identity ---- */}
        <div
          className={cn(
            'flex h-[4.5rem] shrink-0 items-center',
            collapsed ? 'justify-center px-3' : 'px-5',
          )}
        >
          <AnimatePresence mode="wait" initial={false}>
            {collapsed ? (
              <motion.span
                key="mark"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                transition={{ duration: durations.fast, ease: easeEntrance }}
                className="text-brass-500"
              >
                <Emblem size={28} />
              </motion.span>
            ) : (
              <motion.div
                key="wordmark"
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -8 }}
                transition={{ duration: durations.fast, ease: easeEntrance }}
                className="flex min-w-0 items-center gap-3"
              >
                <Wordmark />
                <span className="ml-auto shrink-0 font-mono text-[0.5625rem] tracking-[0.1em] text-parchment-faint/70">
                  v{APP_VERSION}
                </span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="hairline mx-4" />

        {/* ---- Navigation ---- */}
        <SidebarNav collapsed={collapsed} className="flex-1 px-3 py-4" />

        <div className="hairline mx-4" />

        {/* ---- Footer actions ---- */}
        <div className="flex flex-col gap-1 p-3">
          <SidebarButton
            icon={LogOut}
            label="Logout"
            collapsed={collapsed}
            onClick={onRequestSignOut}
            tone="danger"
          />

          <SidebarButton
            icon={collapsed ? PanelLeftOpen : PanelLeftClose}
            label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            collapsed={collapsed}
            onClick={() => setPreference('sidebarCollapsed', !collapsed)}
            aria-expanded={!collapsed}
          />
        </div>
      </div>
    </motion.aside>
  )
}

/* -------------------------------------------------------------------------
   Mobile drawer
   ---------------------------------------------------------------------- */

function MobileDrawer({
  open,
  onClose,
  onRequestSignOut,
}: {
  open: boolean
  onClose: () => void
  onRequestSignOut: () => void
}) {
  useEffect(() => {
    if (!open) return

    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }

    const { body } = document
    const previousOverflow = body.style.overflow
    body.style.overflow = 'hidden'
    document.addEventListener('keydown', handleKey)

    return () => {
      body.style.overflow = previousOverflow
      document.removeEventListener('keydown', handleKey)
    }
  }, [open, onClose])

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-60 lg:hidden">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.2, ease: easeExit } }}
            transition={{ duration: durations.normal, ease: easeEntrance }}
            onClick={onClose}
            className="absolute inset-0 bg-abyss/72 backdrop-blur-md"
            aria-hidden
          />

          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="Portal navigation"
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%', transition: { duration: 0.26, ease: easeExit } }}
            transition={{ type: 'spring', stiffness: 300, damping: 34 }}
            className={cn(
              'surface-glass-solid absolute inset-y-0 left-0 flex w-[min(19rem,86vw)]',
              'flex-col shadow-lift',
            )}
          >
            <div className="flex h-[4.5rem] shrink-0 items-center justify-between px-5">
              <Wordmark />

              <button
                type="button"
                onClick={onClose}
                aria-label="Close navigation"
                autoFocus
                className={cn(
                  'grid size-10 place-items-center rounded-xl text-parchment-mute',
                  'transition-colors duration-[var(--duration-fast)]',
                  'hover:bg-parchment/[0.06] hover:text-parchment',
                  'focus-visible:outline-2 focus-visible:outline-brass-500',
                )}
              >
                <X size={18} strokeWidth={1.9} aria-hidden />
              </button>
            </div>

            <div className="hairline mx-4" />

            <SidebarNav collapsed={false} onNavigate={onClose} className="flex-1 px-3 py-4" />

            <div className="hairline mx-4" />

            <div className="p-3">
              <SidebarButton
                icon={LogOut}
                label="Logout"
                collapsed={false}
                tone="danger"
                onClick={() => {
                  onClose()
                  onRequestSignOut()
                }}
              />
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  )
}

/* -------------------------------------------------------------------------
   Shared navigation list
   ---------------------------------------------------------------------- */

function SidebarNav({
  collapsed,
  onNavigate,
  className,
}: {
  collapsed: boolean
  onNavigate?: () => void
  className?: string
}) {
  return (
    <nav className={cn('overflow-y-auto', className)}>
      <ul className="flex flex-col gap-1">
        {NAV_ITEMS.map((item) => (
          <li key={item.id}>
            <SidebarLink item={item} collapsed={collapsed} onNavigate={onNavigate} />
          </li>
        ))}
      </ul>
    </nav>
  )
}

function SidebarLink({
  item,
  collapsed,
  onNavigate,
}: {
  item: NavItem
  collapsed: boolean
  onNavigate?: () => void
}) {
  const Icon = item.icon

  return (
    <NavLink
      to={item.to}
      end={item.end}
      onClick={onNavigate}
      title={collapsed ? item.label : undefined}
      className={({ isActive }) =>
        cn(
          'group/nav relative flex items-center rounded-2xl',
          'transition-colors duration-[var(--duration-normal)] ease-standard',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass-500',
          collapsed ? 'h-12 justify-center px-0' : 'h-12 gap-3 px-3.5',
          isActive
            ? 'bg-ember-800/45 text-parchment'
            : 'text-parchment-mute hover:bg-parchment/[0.05] hover:text-parchment-dim',
        )
      }
    >
      {({ isActive }) => (
        <>
          {/* Left accent bar. `layoutId` slides it between destinations rather
              than cross-fading, which reads as one indicator moving. */}
          {isActive && (
            <motion.span
              layoutId="sidebar-active-accent"
              aria-hidden
              className="absolute top-1/2 left-0 h-6 w-[3px] -translate-y-1/2 rounded-r-full bg-brass-500"
              transition={{ type: 'spring', stiffness: 380, damping: 32 }}
            />
          )}

          <Icon
            size={19}
            strokeWidth={1.7}
            aria-hidden
            className={cn(
              'shrink-0 transition-colors duration-[var(--duration-normal)]',
              isActive ? 'text-brass-400' : 'text-parchment-faint group-hover/nav:text-brass-500/80',
            )}
          />

          {!collapsed && (
            <span className="min-w-0 flex-1 truncate text-[0.8125rem] font-medium">
              {item.label}
            </span>
          )}

          {collapsed && <span className="sr-only">{item.label}</span>}
        </>
      )}
    </NavLink>
  )
}

/* -------------------------------------------------------------------------
   Sidebar action button - same metrics as a nav link, no route.
   ---------------------------------------------------------------------- */

function SidebarButton({
  icon: Icon,
  label,
  collapsed,
  onClick,
  tone = 'neutral',
  ...rest
}: {
  icon: typeof LogOut
  label: string
  collapsed: boolean
  onClick: () => void
  tone?: 'neutral' | 'danger'
} & React.ComponentPropsWithoutRef<'button'>) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={collapsed ? label : undefined}
      aria-label={collapsed ? label : undefined}
      className={cn(
        'group/action flex h-12 items-center rounded-2xl',
        'transition-colors duration-[var(--duration-normal)] ease-standard',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass-500',
        collapsed ? 'justify-center px-0' : 'gap-3 px-3.5',
        tone === 'danger'
          ? 'text-parchment-mute hover:bg-alert/10 hover:text-alert'
          : 'text-parchment-mute hover:bg-parchment/[0.05] hover:text-parchment-dim',
      )}
      {...rest}
    >
      <Icon
        size={19}
        strokeWidth={1.7}
        aria-hidden
        className="shrink-0 text-parchment-faint transition-colors duration-[var(--duration-normal)] group-hover/action:text-current"
      />
      {!collapsed && (
        <span className="min-w-0 flex-1 truncate text-left text-[0.8125rem] font-medium">
          {label}
        </span>
      )}
    </button>
  )
}
