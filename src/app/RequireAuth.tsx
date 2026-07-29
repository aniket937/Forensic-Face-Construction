import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '@/session/authStore'

/* ============================================================================
   RequireAuth

   Route guard for the investigation portal.

   The attempted path is carried through to the sign-in screen so the officer
   lands where they were going rather than being dumped on the dashboard -
   `replace` keeps the guarded URL out of history, so Back does not bounce them
   between the two.
   ========================================================================= */

export function RequireAuth() {
  const { officer } = useAuth()
  const location = useLocation()

  if (!officer) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    )
  }

  return <Outlet />
}
