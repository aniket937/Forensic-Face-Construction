import { Suspense, useEffect } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import {
  LandingPage,
  LoginPage,
  NotFoundPage,
  PORTAL_ROUTES,
  routeGroup,
  titleForPath,
} from './routes'
import { RequireAuth } from './RequireAuth'
import { RouteFallback } from './RouteFallback'
import { DashboardLayout } from '@/components/layout/DashboardLayout'

/* ============================================================================
   RouteShell

   Owns three things individual routes should not each re-solve:
     - the exit/enter crossfade between top-level sections
     - scroll restoration on navigation
     - the document title

   `Suspense` sits outside `AnimatePresence` on purpose. Inverting them makes
   the boundary the animated child, and the outgoing page is then replaced by
   the fallback before it can play its exit.
   ========================================================================= */

function useRouteEffects() {
  const location = useLocation()

  useEffect(() => {
    // Hash links are in-page anchors - the browser already scrolls correctly
    // and resetting here would fight it.
    if (location.hash) return
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior })
  }, [location.pathname, location.hash])

  useEffect(() => {
    document.title = titleForPath(location.pathname)
  }, [location.pathname])
}

export function RouteShell() {
  const location = useLocation()
  useRouteEffects()

  return (
    <Suspense fallback={<RouteFallback />}>
      {/* Keyed by transition group, not by pathname: the portal shell must
          survive navigation between its own sections. */}
      <AnimatePresence mode="wait" initial={false}>
        <Routes location={location} key={routeGroup(location.pathname)}>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />

          <Route element={<RequireAuth />}>
            <Route path="/dashboard" element={<DashboardLayout />}>
              {PORTAL_ROUTES.map(({ path, Component }) =>
                path === '' ? (
                  <Route key="index" index element={<Component />} />
                ) : (
                  <Route key={path} path={path} element={<Component />} />
                ),
              )}
            </Route>
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </AnimatePresence>
    </Suspense>
  )
}
