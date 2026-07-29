import { Component, Suspense, lazy, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { cn } from '@/lib/cn'
import { easeEntrance } from '@/lib/motion'
import type { HeadParameters } from './headParameters'
import type { AssemblyStep } from './assembly'

/* ============================================================================
   GeneratedHead

   Mounts the WebGL viewport for a generated head.

   Nothing renders until there is something to render: the component is only
   given parameters once a description has been submitted, so no default or
   sample face is ever on screen.
   ========================================================================= */

const HeadScene = lazy(() => import('./HeadScene'))

class SceneErrorBoundary extends Component<
  { children: ReactNode; onError?: () => void },
  { failed: boolean }
> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: unknown) {
    console.warn('[GeneratedHead] WebGL unavailable.', error)
    this.props.onError?.()
  }

  render() {
    return this.state.failed ? null : this.props.children
  }
}

export interface GeneratedHeadProps {
  parameters: HeadParameters
  revealed: ReadonlySet<AssemblyStep>
  spin?: number
  interactive?: boolean
  landmarks?: boolean
  /** Called if the scene cannot run, so the caller can explain why. */
  onUnavailable?: () => void
  className?: string
}

export function GeneratedHead({
  parameters,
  revealed,
  spin = 0.06,
  interactive = true,
  landmarks = true,
  onUnavailable,
  className,
}: GeneratedHeadProps) {
  const prefersReduced = useReducedMotion()
  const containerRef = useRef<HTMLDivElement>(null)
  const [inView, setInView] = useState(true)

  /* Stop the render loop when the viewport scrolls away. A continuously
     rendering canvas nobody is looking at is the single largest avoidable
     cost on this page. */
  useEffect(() => {
    const element = containerRef.current
    if (!element || typeof IntersectionObserver === 'undefined') return

    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), {
      rootMargin: '160px',
    })

    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={containerRef} className={cn('relative isolate h-full w-full', className)}>
      <div
        aria-hidden
        className={cn(
          'pointer-events-none absolute inset-[8%] rounded-full blur-2xl',
          'bg-[radial-gradient(circle_at_50%_46%,rgb(192_132_87/0.2),transparent_66%)]',
          !prefersReduced && 'animate-breathe',
        )}
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.97 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.8, ease: easeEntrance }}
        className="absolute inset-0"
      >
        <SceneErrorBoundary onError={() => onUnavailable?.()}>
          <Suspense fallback={null}>
            <HeadScene
              parameters={parameters}
              revealed={revealed}
              spin={prefersReduced ? 0 : spin}
              interactive={interactive}
              landmarks={landmarks}
              active={inView}
            />
          </Suspense>
        </SceneErrorBoundary>
      </motion.div>
    </div>
  )
}
