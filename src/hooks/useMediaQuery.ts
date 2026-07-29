import { useSyncExternalStore } from 'react'

const noopSubscribe = () => () => {}

/**
 * Subscribes to a CSS media query from JS.
 *
 * Uses `useSyncExternalStore` so the value is correct on the very first paint
 * - important for the hero, where mounting a WebGL canvas and then tearing it
 * down again on a phone would be both janky and wasteful.
 */
export function useMediaQuery(query: string): boolean {
  const subscribe = (onChange: () => void) => {
    if (typeof window === 'undefined') return noopSubscribe()
    const list = window.matchMedia(query)
    list.addEventListener('change', onChange)
    return () => list.removeEventListener('change', onChange)
  }

  const getSnapshot = () =>
    typeof window === 'undefined' ? false : window.matchMedia(query).matches

  return useSyncExternalStore(subscribe, getSnapshot, () => false)
}

/** Tailwind's `md` breakpoint, mirrored for JS-driven layout decisions. */
export const useIsTablet = () => useMediaQuery('(min-width: 48rem)')

/** Tailwind's `lg` breakpoint. */
export const useIsDesktop = () => useMediaQuery('(min-width: 64rem)')

/**
 * True when the device can actually afford a continuously-rendering WebGL
 * scene: fine pointer, enough logical CPU, and a real viewport.
 */
export function useCanRenderScene(): boolean {
  const isDesktop = useIsDesktop()
  const coarse = useMediaQuery('(pointer: coarse)')
  const lowCore =
    typeof navigator !== 'undefined' && (navigator.hardwareConcurrency ?? 8) <= 4

  return isDesktop && !coarse && !lowCore
}
