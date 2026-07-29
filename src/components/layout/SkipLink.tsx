import { cn } from '@/lib/cn'

/* ============================================================================
   SkipLink

   Visually hidden until focused. The first thing a keyboard user reaches, so
   they are not forced through the entire navigation to get to the content.
   ========================================================================= */

export function SkipLink({ href = '#main' }: { href?: string }) {
  return (
    <a
      href={href}
      className={cn(
        'sr-only focus:not-sr-only',
        'focus:fixed focus:top-4 focus:left-4 focus:z-[200]',
        'focus:rounded-xl focus:bg-ember-700 focus:px-5 focus:py-3',
        'focus:text-sm focus:font-medium focus:text-parchment focus:shadow-lift',
        'focus:outline-2 focus:outline-offset-3 focus:outline-brass-500',
      )}
    >
      Skip to main content
    </a>
  )
}
