import { lazy } from 'react'
import type { ComponentType } from 'react'

/* ============================================================================
   Route table.

   Declared as data so navigation, the command palette and the document title
   can all read from one place. Every route is code-split: the landing page's
   WebGL work should never be in the bundle a user downloads to reach the
   sign-in screen, and the portal should never be in the public bundle at all.
   ========================================================================= */

export interface RouteDefinition {
  /** Path relative to its parent, as react-router expects for nested routes. */
  path: string
  Component: ComponentType
  title: string
}

export const LandingPage = lazy(() => import('@/pages/LandingPage'))
export const LoginPage = lazy(() => import('@/pages/LoginPage'))
export const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'))

/** Portal sections, rendered inside the persistent dashboard shell. */
export const PORTAL_ROUTES: RouteDefinition[] = [
  {
    path: '',
    Component: lazy(() => import('@/pages/dashboard/DashboardHome')),
    title: 'Dashboard · Investigation Portal',
  },
  {
    path: 'case',
    Component: lazy(() => import('@/pages/dashboard/CaseInformationPage')),
    title: 'Case information · Investigation Portal',
  },
  {
    path: 'witness',
    Component: lazy(() => import('@/pages/dashboard/WitnessDescriptionPage')),
    title: 'Witness description · Investigation Portal',
  },
  {
    path: 'faces',
    Component: lazy(() => import('@/pages/dashboard/GeneratedFacesPage')),
    title: 'Generated faces · Investigation Portal',
  },
  {
    path: 'settings',
    Component: lazy(() => import('@/pages/dashboard/SettingsPage')),
    title: 'Settings · Investigation Portal',
  },
]

const TITLES: Record<string, string> = {
  '/': 'Forensic Face Reconstruction & Identification System',
  '/login': 'Sign in · Investigation Portal',
  ...Object.fromEntries(
    PORTAL_ROUTES.map((route) => [
      route.path ? `/dashboard/${route.path}` : '/dashboard',
      route.title,
    ]),
  ),
}

export function titleForPath(pathname: string): string {
  return TITLES[pathname] ?? 'Not found · FFRIS'
}

/**
 * The transition group a path belongs to.
 *
 * Moving between portal sections must not remount the dashboard shell - the
 * sidebar and header stay put and only the outlet animates - so every
 * `/dashboard/*` path shares one group.
 */
export function routeGroup(pathname: string): string {
  return pathname.startsWith('/dashboard') ? 'portal' : pathname
}
