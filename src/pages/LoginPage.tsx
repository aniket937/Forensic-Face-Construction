import { useCallback, useRef } from 'react'
import { Link, Navigate, useNavigate, useLocation } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import type { Variants } from 'framer-motion'
import { cn } from '@/lib/cn'
import { PageTransition } from '@/components/layout/PageTransition'
import { SkipLink } from '@/components/layout/SkipLink'
import { AmbientBackground } from '@/components/visual/AmbientBackground'
import { PortalNarrative } from '@/components/auth/PortalNarrative'
import { SignInCard } from '@/components/auth/SignInCard'
import { Wordmark } from '@/components/brand/Emblem'
import { useAuth } from '@/session/authStore'
import { APP_BUILD, APP_VERSION } from '@/content/landing'
import { easeEntrance, easeExit, durations } from '@/lib/motion'

/* ============================================================================
   LoginPage

   55 / 45 split above `lg`, stacked below it. The narrative panel leads on
   desktop because it explains what the officer is entering; on a phone the
   credential card comes first, because someone on a handset is signing in, not
   reading.

   The exit is bespoke: as the session opens the whole screen scales up a
   fraction and blurs away, so the dashboard feels like it was behind this
   screen rather than replacing it.
   ========================================================================= */

const AUTH_EXIT: Variants = {
  initial: { opacity: 0, y: 16 },
  animate: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: durations.page, ease: easeEntrance },
  },
  exit: {
    opacity: 0,
    scale: 1.03,
    filter: 'blur(6px)',
    transition: { duration: 0.42, ease: easeExit },
  },
}

interface LocationState {
  /** Route the officer was trying to reach before the guard intervened. */
  from?: string
}

export default function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { officer } = useAuth()

  const intended = (location.state as LocationState | null)?.from

  /* Captured at mount, not read live. An officer who already has a session is
     sent straight through; one who signs in *here* must not be redirected the
     instant `signIn` resolves, or the granted confirmation is cut short. */
  const hadSessionOnArrival = useRef(Boolean(officer))

  const handleAuthenticated = useCallback(() => {
    navigate(intended ?? '/dashboard', { replace: true })
  }, [navigate, intended])

  if (hadSessionOnArrival.current) {
    return <Navigate to={intended ?? '/dashboard'} replace />
  }

  return (
    <PageTransition variants={AUTH_EXIT}>
      <SkipLink href="#sign-in" />
      <AmbientBackground grid particles constellation scan intensity={0.9} fixed />

      <div className="relative flex min-h-[100svh] flex-col">
        {/* Slim bar - the only way back to the public site. */}
        <div className="flex items-center justify-between px-gutter py-6">
          <Link
            to="/"
            className={cn(
              'group/back inline-flex items-center gap-3 rounded-lg',
              'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brass-500',
            )}
          >
            <ArrowLeft
              size={16}
              strokeWidth={1.9}
              aria-hidden
              className={cn(
                'text-parchment-faint transition-all duration-[var(--duration-normal)]',
                'group-hover/back:-translate-x-0.5 group-hover/back:text-brass-500',
              )}
            />
            <Wordmark />
          </Link>

          <span className="hidden font-mono text-[0.6875rem] tracking-[0.12em] text-parchment-faint/70 uppercase sm:block">
            v{APP_VERSION} · {APP_BUILD}
          </span>
        </div>

        <div
          className={cn(
            'flex flex-1 flex-col items-center gap-14 px-gutter pt-6 pb-16',
            'lg:grid lg:grid-cols-[55fr_45fr] lg:items-center lg:gap-16 lg:pt-10 lg:pb-20',
            'xl:gap-24',
          )}
        >
          {/* Narrative - second in the DOM on mobile so the form leads there,
              reordered to the left on desktop where it sets the context. */}
          <div className="order-2 flex w-full justify-center lg:order-1 lg:justify-end">
            <PortalNarrative />
          </div>

          <main
            id="sign-in"
            className="order-1 flex w-full justify-center lg:order-2 lg:justify-start"
          >
            <SignInCard onAuthenticated={handleAuthenticated} />
          </main>
        </div>
      </div>
    </PageTransition>
  )
}
