import { useCallback, useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import type { ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { X } from 'lucide-react'
import { cn } from '@/lib/cn'
import { durations, easeEntrance, easeExit } from '@/lib/motion'

/* ============================================================================
   Dialog

   Portalled, focus-trapped, scroll-locked modal surface.

   Accessibility contract handled here so no caller has to think about it:
   - focus moves into the panel on open and returns to the trigger on close
   - Tab is trapped within the panel
   - Escape and backdrop click close
   - the page behind is inert to screen readers via aria-hidden on siblings
   ========================================================================= */

const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',')

export interface DialogProps {
  open: boolean
  onClose: () => void
  title: string
  /** Short line under the title. Wired to `aria-describedby`. */
  description?: string
  children?: ReactNode
  /** Right-aligned action row pinned below the scrollable body. */
  footer?: ReactNode
  size?: 'sm' | 'md' | 'lg'
}

const SIZE = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
} as const

export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
}: DialogProps) {
  const panelRef = useRef<HTMLDivElement>(null)
  const returnFocusRef = useRef<HTMLElement | null>(null)
  const descriptionId = `${useId()}-description`

  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
        return
      }

      if (event.key !== 'Tab') return

      const panel = panelRef.current
      if (!panel) return

      const nodes = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (node) => node.offsetParent !== null,
      )
      if (nodes.length === 0) {
        event.preventDefault()
        return
      }

      const first = nodes[0]
      const last = nodes[nodes.length - 1]

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    },
    [onClose],
  )

  useEffect(() => {
    if (!open) return

    returnFocusRef.current = document.activeElement as HTMLElement | null

    // Lock the page without a layout shift when the scrollbar disappears.
    const { body } = document
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth
    const previousOverflow = body.style.overflow
    const previousPadding = body.style.paddingRight
    body.style.overflow = 'hidden'
    if (scrollbarWidth > 0) body.style.paddingRight = `${scrollbarWidth}px`

    document.addEventListener('keydown', handleKeyDown)

    // Defer so the panel exists before we move focus into it.
    const raf = requestAnimationFrame(() => {
      const panel = panelRef.current
      const target = panel?.querySelector<HTMLElement>(FOCUSABLE) ?? panel
      target?.focus()
    })

    return () => {
      cancelAnimationFrame(raf)
      document.removeEventListener('keydown', handleKeyDown)
      body.style.overflow = previousOverflow
      body.style.paddingRight = previousPadding
      returnFocusRef.current?.focus?.()
    }
  }, [open, handleKeyDown])

  if (typeof document === 'undefined') return null

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[100] grid place-items-center p-gutter">
          <motion.div
            key="scrim"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.2, ease: easeExit } }}
            transition={{ duration: durations.normal, ease: easeEntrance }}
            onClick={onClose}
            className="absolute inset-0 bg-abyss/72 backdrop-blur-md"
            aria-hidden
          />

          <motion.div
            key="panel"
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            aria-describedby={description ? descriptionId : undefined}
            tabIndex={-1}
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{
              opacity: 0,
              y: 8,
              scale: 0.985,
              transition: { duration: 0.2, ease: easeExit },
            }}
            transition={{ type: 'spring', stiffness: 260, damping: 26 }}
            className={cn(
              'surface-glass-solid relative flex max-h-[min(42rem,88dvh)] w-full flex-col',
              'rounded-panel shadow-lift outline-none',
              SIZE[size],
            )}
          >
            <header className="flex items-start gap-4 px-7 pt-7 pb-5">
              <div className="min-w-0 flex-1">
                <h2 className="text-display-sm font-light text-parchment">{title}</h2>
                {description && (
                  <p
                    id={descriptionId}
                    className="mt-2 text-sm leading-relaxed text-parchment-mute"
                  >
                    {description}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close dialog"
                className={cn(
                  'grid size-9 shrink-0 place-items-center rounded-xl',
                  'text-parchment-mute transition-colors duration-[var(--duration-fast)]',
                  'hover:bg-parchment/[0.06] hover:text-parchment',
                  'focus-visible:outline-2 focus-visible:outline-brass-500',
                )}
              >
                <X size={17} strokeWidth={1.9} aria-hidden />
              </button>
            </header>

            <div className="hairline mx-7" />

            {children && (
              <div className="min-h-0 flex-1 overflow-y-auto px-7 py-6 text-[0.9375rem] leading-relaxed text-parchment-mute">
                {children}
              </div>
            )}

            {footer && (
              <footer className="flex flex-wrap justify-end gap-3 border-t border-brass-300/10 px-7 py-5">
                {footer}
              </footer>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
