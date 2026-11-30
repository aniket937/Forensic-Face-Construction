import { Suspense, useCallback, useEffect, useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { SkipLink } from '@/components/layout/SkipLink'
import { Skeleton, SkeletonText } from '@/components/ui/Skeleton'
import { Sidebar } from '@/components/dashboard/Sidebar'
import { useRailWidth } from '@/components/dashboard/sidebarMetrics'
import { DashboardHeader } from '@/components/dashboard/DashboardHeader'
import { CommandPalette } from '@/components/dashboard/CommandPalette'
import { SignOutDialog } from '@/components/dashboard/SignOutDialog'
import { AmbientBackground } from '@/components/visual/AmbientBackground'
import { useIsDesktop } from '@/hooks/useMediaQuery'
import { durations, easeEntrance, pageTransition } from '@/lib/motion'

/* ============================================================================
   DashboardLayout

   The persistent portal shell: sidebar, header, and the animated outlet.

   The shell deliberately sits outside the route transition. Navigating between
   portal sections re-animates the content only - the sidebar and header stay
   put, which is what separates an application from a set of pages.
   ========================================================================= */

export function DashboardLayout() {
  const location = useLocation()
  const navigate = useNavigate()
  const railWidth = useRailWidth()
  const isDesktop = useIsDesktop()

  const [drawerOpen, setDrawerOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [signOutOpen, setSignOutOpen] = useState(false)

  /* Close the drawer on navigation - a drawer left open over the page the
     officer just chose is the classic mobile-nav bug. */
  useEffect(() => {
    setDrawerOpen(false)
  }, [location.pathname])

  /* Ctrl/⌘ K opens the palette from anywhere in the portal. */
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!event.key || event.key.toLowerCase() !== 'k' || !(event.metaKey || event.ctrlKey)) return
      event.preventDefault()
      setSearchOpen((open) => !open)
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  const handleSignedOut = useCallback(() => {
    setSignOutOpen(false)
    navigate('/', { replace: true })
  }, [navigate])

  return (
    /* Opacity only. A transform here would turn this element into the
       containing block for the fixed sidebar, header and backdrop. */
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: durations.page, ease: easeEntrance }}
      className="relative min-h-[100svh]"
    >
      <SkipLink />
      <AmbientBackground grid particles={false} intensity={0.55} fixed />

      <Sidebar
        drawerOpen={drawerOpen}
        onDrawerClose={() => setDrawerOpen(false)}
        onRequestSignOut={() => setSignOutOpen(true)}
      />

      {/* The rail is fixed, so the content column reserves its width rather
          than sitting under it. Below `lg` the rail becomes a drawer and the
          reservation drops to zero - decided in JS rather than with an
          `!important` class, because the padding is an animated inline style. */}
      <motion.div
        initial={false}
        animate={{ paddingLeft: isDesktop ? railWidth : 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 30 }}
        className="relative flex min-h-[100svh] flex-col"
      >
        <DashboardHeader
          onOpenDrawer={() => setDrawerOpen(true)}
          onOpenSearch={() => setSearchOpen(true)}
          onRequestSignOut={() => setSignOutOpen(true)}
        />

        <main id="main" className="flex-1 px-3 pb-10 sm:px-4 lg:pr-6">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={location.pathname}
              variants={pageTransition}
              initial="initial"
              animate="animate"
              exit="exit"
              className="pt-6 sm:pt-8"
            >
              {/* A local boundary, so a section chunk that has not loaded yet
                  swaps out the content and leaves the shell standing. */}
              <Suspense fallback={<PortalSectionSkeleton />}>
                <Outlet />
              </Suspense>
            </motion.div>
          </AnimatePresence>
        </main>
      </motion.div>

      <CommandPalette open={searchOpen} onClose={() => setSearchOpen(false)} />

      <SignOutDialog
        open={signOutOpen}
        onClose={() => setSignOutOpen(false)}
        onSignedOut={handleSignedOut}
      />
    </motion.div>
  )
}

/* -------------------------------------------------------------------------
   PortalSectionSkeleton

   Holds the shape of a portal section - heading block, then a card grid -
   while its chunk arrives. Same rhythm as the real pages, so the content
   settles into place rather than displacing a spinner.
   ---------------------------------------------------------------------- */

function PortalSectionSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="mx-auto flex w-full max-w-[84rem] flex-col gap-9"
    >
      <div className="flex flex-col gap-4">
        <Skeleton className="h-3 w-28 rounded-full" />
        <Skeleton className="h-9 w-72 rounded-xl" />
        <SkeletonText lines={2} className="max-w-lg" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((index) => (
          <Skeleton key={index} shape="block" className="h-44" />
        ))}
      </div>

      <span className="sr-only">Loading this section</span>
    </div>
  )
}
