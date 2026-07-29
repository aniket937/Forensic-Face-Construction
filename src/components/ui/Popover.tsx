import { useEffect, useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { cn } from '@/lib/cn'
import { durations, easeEntrance, easeExit } from '@/lib/motion'

/* ============================================================================
   Popover

   An anchored dropdown. Handles the parts every menu needs and every menu
   otherwise re-implements: outside click, Escape, focus return to the trigger,
   and `aria-expanded` wiring.

   Positioned with plain CSS rather than a floating-element library - the two
   menus in this product are both top-right anchored, and pulling in a
   positioning engine for that would be unjustified weight.
   ========================================================================= */

export interface PopoverProps {
  /** Receives the props that must land on the trigger element. */
  trigger: (props: {
    ref: React.Ref<HTMLButtonElement>
    onClick: () => void
    'aria-expanded': boolean
    'aria-haspopup': 'menu'
    'aria-controls': string
    id: string
  }) => ReactNode
  children: ReactNode
  /** Which edge the panel aligns to. */
  align?: 'start' | 'end'
  /** Accessible name for the panel. */
  label: string
  className?: string
  panelClassName?: string
}

export function Popover({
  trigger,
  children,
  align = 'end',
  label,
  className,
  panelClassName,
}: PopoverProps) {
  const [open, setOpen] = useState(false)

  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  const panelId = useId()
  const triggerId = `${panelId}-trigger`

  useEffect(() => {
    if (!open) return

    const handlePointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false)
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      setOpen(false)
      triggerRef.current?.focus()
    }

    // `pointerdown`, not `click`: closing on mouse-down matches every native
    // menu and avoids the panel eating the click that dismissed it.
    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  /* Move focus into the panel so keyboard users are not left behind. */
  useEffect(() => {
    if (!open) return
    const frame = requestAnimationFrame(() => {
      const first = panelRef.current?.querySelector<HTMLElement>(
        'button, a[href], [tabindex]:not([tabindex="-1"])',
      )
      first?.focus()
    })
    return () => cancelAnimationFrame(frame)
  }, [open])

  return (
    <div ref={containerRef} className={cn('relative', className)}>
      {trigger({
        ref: triggerRef,
        onClick: () => setOpen((value) => !value),
        'aria-expanded': open,
        'aria-haspopup': 'menu',
        'aria-controls': panelId,
        id: triggerId,
      })}

      <AnimatePresence>
        {open && (
          <motion.div
            ref={panelRef}
            id={panelId}
            role="menu"
            aria-label={label}
            aria-labelledby={triggerId}
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{
              opacity: 0,
              y: -4,
              scale: 0.98,
              transition: { duration: 0.15, ease: easeExit },
            }}
            transition={{ duration: durations.normal, ease: easeEntrance }}
            onClick={() => setOpen(false)}
            className={cn(
              'surface-glass-solid absolute top-[calc(100%+0.625rem)] z-50',
              'origin-top overflow-hidden rounded-card shadow-lift',
              align === 'end' ? 'right-0' : 'left-0',
              panelClassName,
            )}
          >
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/* -------------------------------------------------------------------------
   MenuItem - a row inside a popover. Renders as a button or a link.
   ---------------------------------------------------------------------- */

export interface MenuItemProps {
  icon?: React.ComponentType<{ size?: number; strokeWidth?: number }>
  children: ReactNode
  onClick?: () => void
  tone?: 'neutral' | 'danger'
  /** Renders a right-aligned hint, e.g. a shortcut. */
  hint?: string
}

export function MenuItem({
  icon: Icon,
  children,
  onClick,
  tone = 'neutral',
  hint,
}: MenuItemProps) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className={cn(
        'flex w-full items-center gap-3 px-4 py-2.5 text-left text-[0.8125rem]',
        'transition-colors duration-[var(--duration-fast)]',
        'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brass-500',
        tone === 'danger'
          ? 'text-parchment-mute hover:bg-alert/10 hover:text-alert'
          : 'text-parchment-dim hover:bg-parchment/[0.06] hover:text-parchment',
      )}
    >
      {Icon && <Icon size={16} strokeWidth={1.8} />}
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {hint && (
        <span className="shrink-0 font-mono text-[0.625rem] text-parchment-faint">{hint}</span>
      )}
    </button>
  )
}

export function MenuSeparator() {
  return <div role="separator" className="my-1 h-px bg-brass-300/10" />
}
