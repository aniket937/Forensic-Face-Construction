import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, ChevronDown } from 'lucide-react'
import { cn } from '@/lib/cn'
import { controlSurface } from './controlSurface'
import { durations, easeEntrance, easeExit } from '@/lib/motion'

/* ============================================================================
   Select

   A listbox, not a native `<select>`.

   The brief rules out browser default form styling, and a native select's
   dropdown is drawn by the operating system, so its open state can never
   match the rest of the product. This implements the ARIA combobox pattern
   instead: focus stays on the trigger and the active option is announced via
   `aria-activedescendant`, which is both simpler and more robust than moving
   focus into the list.

   Full keyboard support: Up/Down to move, Home/End to jump, Enter or Space to
   commit, Escape to dismiss, and printable characters to type ahead.
   ========================================================================= */

export interface SelectOption<T extends string> {
  value: T
  label: string
  /** Secondary line, shown under the label in the list only. */
  detail?: string
}

export interface SelectProps<T extends string> {
  value: T | ''
  onChange: (value: T) => void
  options: readonly SelectOption<T>[]
  placeholder?: string
  id?: string
  invalid?: boolean
  disabled?: boolean
  'aria-describedby'?: string
  className?: string
}

export function Select<T extends string>({
  value,
  onChange,
  options,
  placeholder = 'Select an option',
  id,
  invalid = false,
  disabled = false,
  'aria-describedby': describedBy,
  className,
}: SelectProps<T>) {
  const generatedId = useId()
  const triggerId = id ?? generatedId
  const listId = `${generatedId}-listbox`

  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)

  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const listRef = useRef<HTMLUListElement>(null)

  /** Buffer for type-ahead, cleared after a pause in typing. */
  const typeahead = useRef({ query: '', timer: 0 })

  const selectedIndex = options.findIndex((option) => option.value === value)
  const selected = selectedIndex >= 0 ? options[selectedIndex] : null

  const close = useCallback((returnFocus = true) => {
    setOpen(false)
    setActiveIndex(-1)
    if (returnFocus) triggerRef.current?.focus()
  }, [])

  const openList = useCallback(() => {
    if (disabled) return
    setOpen(true)
    // Land on the current value, or the first option when nothing is chosen.
    setActiveIndex(selectedIndex >= 0 ? selectedIndex : 0)
  }, [disabled, selectedIndex])

  const commit = useCallback(
    (index: number) => {
      const option = options[index]
      if (!option) return
      onChange(option.value)
      close()
    },
    [options, onChange, close],
  )

  /* Dismiss on an outside press. `pointerdown` matches native menus and stops
     the panel eating the click that dismissed it. */
  useEffect(() => {
    if (!open) return

    const handlePointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) close(false)
    }

    document.addEventListener('pointerdown', handlePointerDown)
    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [open, close])

  /* Keep the active option in view while arrowing through a long list. */
  useEffect(() => {
    if (!open || activeIndex < 0) return
    listRef.current?.querySelectorAll('li')[activeIndex]?.scrollIntoView({ block: 'nearest' })
  }, [open, activeIndex])

  useEffect(
    () => () => {
      if (typeahead.current.timer) window.clearTimeout(typeahead.current.timer)
    },
    [],
  )

  const runTypeahead = (character: string) => {
    const state = typeahead.current
    window.clearTimeout(state.timer)
    state.query += character.toLowerCase()
    state.timer = window.setTimeout(() => {
      state.query = ''
    }, 600)

    const match = options.findIndex((option) =>
      option.label.toLowerCase().startsWith(state.query),
    )
    if (match < 0) return

    if (open) setActiveIndex(match)
    else onChange(options[match].value)
  }

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (disabled) return

    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        event.preventDefault()
        if (!open) {
          openList()
          return
        }
        const step = event.key === 'ArrowDown' ? 1 : -1
        setActiveIndex((index) => {
          const next = index + step
          if (next < 0) return options.length - 1
          if (next >= options.length) return 0
          return next
        })
        return
      }

      case 'Home':
        if (open) {
          event.preventDefault()
          setActiveIndex(0)
        }
        return

      case 'End':
        if (open) {
          event.preventDefault()
          setActiveIndex(options.length - 1)
        }
        return

      case 'Enter':
      case ' ':
        event.preventDefault()
        if (open) commit(activeIndex)
        else openList()
        return

      case 'Escape':
        if (open) {
          event.preventDefault()
          close()
        }
        return

      case 'Tab':
        if (open) close(false)
        return

      default:
        if (event.key.length === 1 && !event.metaKey && !event.ctrlKey && !event.altKey) {
          event.preventDefault()
          runTypeahead(event.key)
        }
    }
  }

  return (
    <div ref={containerRef} className={cn('relative', className)}>
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-haspopup="listbox"
        aria-activedescendant={open && activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
        disabled={disabled}
        onClick={() => (open ? close() : openList())}
        onKeyDown={handleKeyDown}
        className={cn(
          controlSurface(invalid),
          'flex h-12 items-center justify-between gap-3 px-4 text-left text-[0.9375rem]',
          open && 'border-brass-500/55 bg-abyss/65',
        )}
      >
        <span className={cn('min-w-0 truncate', selected ? 'text-parchment' : 'text-parchment-faint/60')}>
          {selected?.label ?? placeholder}
        </span>

        <ChevronDown
          size={16}
          strokeWidth={1.9}
          aria-hidden
          className={cn(
            'shrink-0 text-parchment-faint transition-transform duration-[var(--duration-normal)] ease-standard',
            open && 'rotate-180 text-brass-500',
          )}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.ul
            ref={listRef}
            id={listId}
            role="listbox"
            aria-labelledby={triggerId}
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.99, transition: { duration: 0.14, ease: easeExit } }}
            transition={{ duration: durations.normal, ease: easeEntrance }}
            className={cn(
              'surface-glass-solid absolute top-[calc(100%+0.5rem)] right-0 left-0 z-50',
              'max-h-64 origin-top overflow-y-auto rounded-card py-1.5 shadow-lift',
            )}
          >
            {options.map((option, index) => {
              const active = index === activeIndex
              const isSelected = option.value === value

              return (
                <li
                  key={option.value}
                  id={`${listId}-${index}`}
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => commit(index)}
                  onPointerMove={() => setActiveIndex(index)}
                  className={cn(
                    'flex cursor-pointer items-start gap-3 px-4 py-2.5',
                    'transition-colors duration-[var(--duration-fast)]',
                    active ? 'bg-parchment/[0.07]' : 'bg-transparent',
                  )}
                >
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span
                      className={cn(
                        'truncate text-[0.875rem]',
                        isSelected ? 'text-parchment' : 'text-parchment-dim',
                      )}
                    >
                      {option.label}
                    </span>
                    {option.detail && (
                      <span className="truncate text-[0.75rem] text-parchment-faint">
                        {option.detail}
                      </span>
                    )}
                  </span>

                  {isSelected && (
                    <Check
                      size={15}
                      strokeWidth={2.2}
                      aria-hidden
                      className="mt-0.5 shrink-0 text-brass-500"
                    />
                  )}
                </li>
              )
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  )
}
