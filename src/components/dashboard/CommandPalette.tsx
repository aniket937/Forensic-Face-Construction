import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { CornerDownLeft, Search } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'
import { NAV_ITEMS } from '@/content/dashboard'
import { useCaseSession } from '@/session/caseStore'
import { STATUS_LABEL } from '@/session/types'
import { formatRelative } from '@/lib/format'
import { durations, easeEntrance, easeExit } from '@/lib/motion'

/* ============================================================================
   CommandPalette

   Ctrl/⌘ K. Searches the two things that exist in this build - portal
   destinations and the session's reconstructions - and navigates to whatever
   is chosen.

   It is a real index over real state rather than a decorative search box: a
   search field that finds nothing is worse than no search field.
   ========================================================================= */

interface Command {
  id: string
  title: string
  subtitle: string
  group: 'Navigate' | 'Reconstructions'
  icon: LucideIcon
  to: string
  /** Lower-cased haystack, built once per record. */
  keywords: string
}

export interface CommandPaletteProps {
  open: boolean
  onClose: () => void
}

export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const navigate = useNavigate()
  const { reconstructions } = useCaseSession()

  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)

  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLUListElement>(null)

  const commands = useMemo<Command[]>(() => {
    const navigation: Command[] = NAV_ITEMS.map((item) => ({
      id: `nav-${item.id}`,
      title: item.label,
      subtitle: item.description,
      group: 'Navigate',
      icon: item.icon,
      to: item.to,
      keywords: `${item.label} ${item.description}`.toLowerCase(),
    }))

    const records: Command[] = reconstructions.map((record) => ({
      id: `record-${record.id}`,
      title: record.subject,
      subtitle: `${record.caseRef} · ${STATUS_LABEL[record.status]} · ${formatRelative(record.createdAt)}`,
      group: 'Reconstructions',
      icon: NAV_ITEMS[2].icon,
      to: `/dashboard/faces?record=${record.id}`,
      keywords:
        `${record.subject} ${record.caseRef} ${record.witness} ${STATUS_LABEL[record.status]}`.toLowerCase(),
    }))

    return [...navigation, ...records]
  }, [reconstructions])

  const results = useMemo(() => {
    const term = query.trim().toLowerCase()
    if (!term) return commands
    return commands.filter((command) => command.keywords.includes(term))
  }, [commands, query])

  /* Reset whenever the palette opens, so it never reopens mid-search. */
  useEffect(() => {
    if (!open) return
    setQuery('')
    setActiveIndex(0)
    const frame = requestAnimationFrame(() => inputRef.current?.focus())
    return () => cancelAnimationFrame(frame)
  }, [open])

  /* Clamp the cursor when filtering shortens the list. */
  useEffect(() => {
    setActiveIndex((index) => (index >= results.length ? 0 : index))
  }, [results.length])

  useEffect(() => {
    if (!open) return

    const { body } = document
    const previousOverflow = body.style.overflow
    body.style.overflow = 'hidden'
    return () => {
      body.style.overflow = previousOverflow
    }
  }, [open])

  const run = (command: Command) => {
    onClose()
    navigate(command.to)
  }

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      onClose()
      return
    }

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (results.length === 0) return

      setActiveIndex((index) => {
        const next =
          event.key === 'ArrowDown'
            ? (index + 1) % results.length
            : (index - 1 + results.length) % results.length

        listRef.current
          ?.querySelectorAll('li')
          [next]?.scrollIntoView({ block: 'nearest' })

        return next
      })
      return
    }

    if (event.key === 'Enter') {
      event.preventDefault()
      const command = results[activeIndex]
      if (command) run(command)
    }
  }

  if (typeof document === 'undefined') return null

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[110] flex items-start justify-center p-gutter pt-[12vh]">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.16, ease: easeExit } }}
            transition={{ duration: durations.normal, ease: easeEntrance }}
            onClick={onClose}
            className="absolute inset-0 bg-abyss/76 backdrop-blur-md"
            aria-hidden
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Search the portal"
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{
              opacity: 0,
              y: -8,
              scale: 0.985,
              transition: { duration: 0.16, ease: easeExit },
            }}
            transition={{ type: 'spring', stiffness: 300, damping: 28 }}
            onKeyDown={handleKeyDown}
            className={cn(
              'surface-glass-solid relative flex max-h-[min(30rem,70dvh)] w-full max-w-xl',
              'flex-col overflow-hidden rounded-panel shadow-lift',
            )}
          >
            {/* ---- Query ---- */}
            <div className="flex items-center gap-3 px-5 py-4">
              <Search size={17} strokeWidth={1.8} aria-hidden className="shrink-0 text-brass-500" />

              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search destinations and reconstructions…"
                aria-label="Search the portal"
                aria-controls="command-results"
                autoComplete="off"
                spellCheck={false}
                className={cn(
                  'min-w-0 flex-1 bg-transparent text-[0.9375rem] text-parchment outline-none',
                  'placeholder:text-parchment-faint/70',
                )}
              />

              <kbd className="shrink-0 rounded-md border border-brass-300/12 bg-parchment/[0.05] px-1.5 py-0.5 font-mono text-[0.625rem] text-parchment-faint">
                Esc
              </kbd>
            </div>

            <div className="hairline" />

            {/* ---- Results ---- */}
            {results.length === 0 ? (
              <div className="px-5 py-12 text-center">
                <p className="text-[0.9375rem] text-parchment-dim">
                  Nothing matches “{query.trim()}”.
                </p>
                <p className="mt-2 text-[0.8125rem] text-parchment-faint">
                  Search covers portal destinations and this session's reconstructions.
                </p>
              </div>
            ) : (
              <ul
                ref={listRef}
                id="command-results"
                role="listbox"
                className="min-h-0 flex-1 overflow-y-auto py-2"
              >
                {results.map((command, index) => {
                  const Icon = command.icon
                  const active = index === activeIndex
                  const startsGroup = index === 0 || results[index - 1].group !== command.group

                  return (
                    <li key={command.id}>
                      {startsGroup && (
                        <p className="px-5 pt-3 pb-1.5 text-[0.625rem] font-medium tracking-[0.16em] text-parchment-faint/70 uppercase">
                          {command.group}
                        </p>
                      )}

                      <button
                        type="button"
                        role="option"
                        aria-selected={active}
                        onClick={() => run(command)}
                        onMouseMove={() => setActiveIndex(index)}
                        className={cn(
                          'flex w-full items-center gap-3.5 px-5 py-2.5 text-left',
                          'transition-colors duration-[var(--duration-fast)]',
                          active ? 'bg-parchment/[0.07]' : 'bg-transparent',
                        )}
                      >
                        <span
                          aria-hidden
                          className={cn(
                            'grid size-9 shrink-0 place-items-center rounded-xl',
                            'transition-colors duration-[var(--duration-fast)]',
                            active
                              ? 'bg-ember-700/50 text-brass-300'
                              : 'bg-parchment/[0.04] text-parchment-faint',
                          )}
                        >
                          <Icon size={16} strokeWidth={1.7} />
                        </span>

                        <span className="flex min-w-0 flex-1 flex-col">
                          <span
                            className={cn(
                              'truncate text-[0.875rem]',
                              active ? 'text-parchment' : 'text-parchment-dim',
                            )}
                          >
                            {command.title}
                          </span>
                          <span className="truncate text-[0.75rem] text-parchment-faint">
                            {command.subtitle}
                          </span>
                        </span>

                        {active && (
                          <CornerDownLeft
                            size={14}
                            strokeWidth={1.9}
                            aria-hidden
                            className="shrink-0 text-brass-500/70"
                          />
                        )}
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}

            <div className="hairline" />

            <div className="flex items-center gap-4 px-5 py-3 text-[0.6875rem] text-parchment-faint">
              <span className="flex items-center gap-1.5">
                <kbd className="rounded border border-brass-300/12 px-1 font-mono">↑</kbd>
                <kbd className="rounded border border-brass-300/12 px-1 font-mono">↓</kbd>
                to navigate
              </span>
              <span className="flex items-center gap-1.5">
                <kbd className="rounded border border-brass-300/12 px-1 font-mono">↵</kbd>
                to open
              </span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
