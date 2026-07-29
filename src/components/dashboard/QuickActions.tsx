import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import { cn } from '@/lib/cn'
import { RevealGroup, RevealItem } from '@/components/ui/Reveal'
import { QUICK_ACTIONS } from '@/content/dashboard'
import type { QuickAction } from '@/content/dashboard'

/* ============================================================================
   QuickActions

   The three destinations an officer opens the portal to reach. Large targets,
   one visual priority, and every one is a real link - so keyboard, middle-click
   and "open in new tab" all behave, which a div with an onClick would break.
   ========================================================================= */

export function QuickActions() {
  return (
    <RevealGroup
      stagger={0.08}
      className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 lg:gap-5"
      aria-label="Quick actions"
    >
      {QUICK_ACTIONS.map((action) => (
        <RevealItem
          key={action.id}
          className={cn('h-full', action.primary && 'md:col-span-2 lg:col-span-1')}
        >
          <ActionTile action={action} />
        </RevealItem>
      ))}
    </RevealGroup>
  )
}

function ActionTile({ action }: { action: QuickAction }) {
  const prefersReduced = useReducedMotion()
  const Icon = action.icon

  return (
    <motion.div
      whileHover={prefersReduced ? undefined : { y: -6 }}
      transition={{ type: 'spring', stiffness: 260, damping: 24 }}
      className="h-full"
    >
      <Link
        to={action.to}
        className={cn(
          'group/tile relative flex h-full flex-col overflow-hidden rounded-card p-6 sm:p-7',
          'transition-[border-color,box-shadow,background-color] duration-[var(--duration-normal)] ease-standard',
          'focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-brass-500',
          action.primary
            ? [
                'border border-brass-500/28 bg-linear-165 from-ember-700/45 via-ember-800/35 to-transparent',
                'shadow-soft hover:border-brass-500/45 hover:shadow-glow-strong',
              ]
            : ['surface-glass shadow-soft', 'hover:border-brass-300/26 hover:shadow-lift'],
        )}
      >
        {/* Warm wash that grows from the icon corner on hover. */}
        <span
          aria-hidden
          className={cn(
            'pointer-events-none absolute -top-16 -left-10 size-48 rounded-full opacity-0',
            'bg-[radial-gradient(circle,rgb(192_132_87/0.16),transparent_70%)] blur-xl',
            'transition-opacity duration-[var(--duration-slow)] ease-standard',
            'group-hover/tile:opacity-100',
          )}
        />

        <div className="flex items-start justify-between gap-4">
          <span
            aria-hidden
            className={cn(
              'grid size-12 shrink-0 place-items-center rounded-2xl ring-1 ring-inset',
              'transition-all duration-[var(--duration-slow)] ease-standard',
              action.primary
                ? 'bg-ember-600/45 text-brass-300 ring-brass-300/22'
                : 'bg-ember-800/40 text-brass-500 ring-brass-300/12',
              'group-hover/tile:bg-ember-600/55 group-hover/tile:text-brass-300',
              'group-hover/tile:ring-brass-300/30',
            )}
          >
            <Icon size={22} strokeWidth={1.5} />
          </span>

          <ArrowRight
            size={18}
            strokeWidth={1.8}
            aria-hidden
            className={cn(
              'mt-1 shrink-0 text-parchment-faint',
              'transition-all duration-[var(--duration-normal)] ease-standard',
              'group-hover/tile:translate-x-1 group-hover/tile:text-brass-500',
            )}
          />
        </div>

        <h3 className="mt-6 text-[1.0625rem] leading-snug font-medium tracking-[-0.015em] text-parchment">
          {action.label}
        </h3>

        <p className="mt-2.5 text-[0.875rem] leading-relaxed text-parchment-mute">
          {action.description}
        </p>

        <span
          aria-hidden
          className={cn(
            'pointer-events-none absolute inset-x-0 bottom-0 h-px origin-center scale-x-0',
            'bg-linear-to-r from-transparent via-brass-500/60 to-transparent opacity-0',
            'transition-all duration-[var(--duration-slow)] ease-standard',
            'group-hover/tile:scale-x-100 group-hover/tile:opacity-100',
          )}
        />
      </Link>
    </motion.div>
  )
}
