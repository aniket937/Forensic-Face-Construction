import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from 'framer-motion'
import { ArrowRight, Menu, X } from 'lucide-react'
import { cn } from '@/lib/cn'
import { Button } from '@/components/ui/Button'
import { Wordmark } from '@/components/brand/Emblem'
import { NAV_LINKS } from '@/content/landing'
import { durations, easeEntrance, easeExit } from '@/lib/motion'

/* ============================================================================
   Navbar

   Transparent over the hero, condensing into a glass bar once the page moves.
   The transition is driven by scroll position rather than a fixed offset so
   it stays correct at any viewport height.
   ========================================================================= */

export function Navbar() {
  const { scrollY } = useScroll()
  const [condensed, setCondensed] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)

  useMotionValueEvent(scrollY, 'change', (value) => {
    // Hysteresis: separate thresholds stop the bar flickering when a user
    // hovers the boundary with a trackpad.
    setCondensed((previous) => (previous ? value > 24 : value > 72))
  })

  // Close the sheet on resize to desktop, so the two navigations never
  // disagree about which is visible.
  useEffect(() => {
    if (!menuOpen) return

    const media = window.matchMedia('(min-width: 64rem)')
    const close = () => setMenuOpen(false)
    media.addEventListener('change', close)

    const { body } = document
    const previousOverflow = body.style.overflow
    body.style.overflow = 'hidden'

    return () => {
      media.removeEventListener('change', close)
      body.style.overflow = previousOverflow
    }
  }, [menuOpen])

  return (
    <>
      <motion.header
        initial={{ y: -24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: durations.slow, ease: easeEntrance, delay: 0.15 }}
        className="fixed inset-x-0 top-0 z-50"
      >
        <div
          className={cn(
            'transition-all duration-[var(--duration-slow)] ease-standard',
            condensed
              ? 'border-b border-brass-300/10 bg-void/72 backdrop-blur-xl'
              : 'border-b border-transparent bg-transparent',
          )}
        >
          <nav
            aria-label="Primary"
            className={cn(
              'mx-auto flex w-full max-w-[86rem] items-center justify-between',
              'px-gutter transition-all duration-[var(--duration-slow)]',
              condensed ? 'h-16' : 'h-20',
            )}
          >
            <Link
              to="/"
              className="rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brass-500"
              aria-label={`${'FFRIS'} - home`}
            >
              <Wordmark />
            </Link>

            <ul className="hidden items-center gap-1 lg:flex">
              {NAV_LINKS.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    className={cn(
                      'relative rounded-xl px-4 py-2 text-[0.8125rem] font-medium',
                      'text-parchment-mute transition-colors duration-[var(--duration-normal)]',
                      'hover:text-parchment',
                      'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass-500',
                      'after:absolute after:inset-x-4 after:-bottom-px after:h-px',
                      'after:origin-center after:scale-x-0 after:bg-brass-500/60',
                      'after:transition-transform after:duration-[var(--duration-normal)]',
                      'after:ease-standard hover:after:scale-x-100',
                    )}
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>

            <div className="flex items-center gap-2">
              <Button
                to="/login"
                size="sm"
                variant="secondary"
                iconAfter={ArrowRight}
                className="hidden sm:inline-flex"
              >
                Sign in
              </Button>

              <button
                type="button"
                onClick={() => setMenuOpen(true)}
                aria-label="Open navigation menu"
                aria-expanded={menuOpen}
                className={cn(
                  'grid size-10 place-items-center rounded-xl lg:hidden',
                  'text-parchment-dim transition-colors duration-[var(--duration-fast)]',
                  'hover:bg-parchment/[0.06] hover:text-parchment',
                  'focus-visible:outline-2 focus-visible:outline-brass-500',
                )}
              >
                <Menu size={19} strokeWidth={1.8} aria-hidden />
              </button>
            </div>
          </nav>
        </div>
      </motion.header>

      <MobileMenu open={menuOpen} onClose={() => setMenuOpen(false)} />
    </>
  )
}

/* -------------------------------------------------------------------------
   MobileMenu - a full-height sheet rather than a dropdown, so the links get
   the same generous spacing the rest of the product uses.
   ---------------------------------------------------------------------- */

function MobileMenu({ open, onClose }: { open: boolean; onClose: () => void }) {
  useEffect(() => {
    if (!open) return
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [open, onClose])

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.24, ease: easeExit } }}
          transition={{ duration: durations.normal, ease: easeEntrance }}
          className="fixed inset-0 z-60 lg:hidden"
        >
          <div className="absolute inset-0 bg-void/94 backdrop-blur-xl" />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
            initial={{ y: -16, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -12, opacity: 0, transition: { duration: 0.22, ease: easeExit } }}
            transition={{ duration: durations.normal, ease: easeEntrance, delay: 0.04 }}
            className="relative flex h-full flex-col px-gutter pt-6 pb-10"
          >
            <div className="flex items-center justify-between">
              <Wordmark />
              <button
                type="button"
                onClick={onClose}
                aria-label="Close navigation menu"
                autoFocus
                className={cn(
                  'grid size-10 place-items-center rounded-xl',
                  'text-parchment-dim transition-colors duration-[var(--duration-fast)]',
                  'hover:bg-parchment/[0.06] hover:text-parchment',
                  'focus-visible:outline-2 focus-visible:outline-brass-500',
                )}
              >
                <X size={19} strokeWidth={1.8} aria-hidden />
              </button>
            </div>

            <ul className="mt-14 flex flex-col gap-1">
              {NAV_LINKS.map((link, index) => (
                <motion.li
                  key={link.href}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{
                    delay: 0.08 + index * 0.06,
                    duration: durations.normal,
                    ease: easeEntrance,
                  }}
                >
                  <a
                    href={link.href}
                    onClick={onClose}
                    className={cn(
                      'flex items-baseline gap-4 rounded-2xl px-3 py-4',
                      'text-display-sm font-light text-parchment-dim',
                      'transition-colors duration-[var(--duration-normal)]',
                      'hover:bg-parchment/[0.04] hover:text-parchment',
                      'focus-visible:outline-2 focus-visible:outline-brass-500',
                    )}
                  >
                    <span className="text-eyebrow tabular-nums text-brass-500/60">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    {link.label}
                  </a>
                </motion.li>
              ))}
            </ul>

            <div className="mt-auto pt-10">
              <Button to="/login" size="lg" fullWidth iconAfter={ArrowRight} onClick={onClose}>
                Enter Investigation Portal
              </Button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
