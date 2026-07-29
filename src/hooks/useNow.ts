import { useEffect, useState } from 'react'

/**
 * A ticking clock.
 *
 * Aligns the first tick to the next interval boundary, so a minute-resolution
 * clock changes exactly when the minute changes rather than drifting by
 * however long the page took to mount.
 */
export function useNow(intervalMs = 1000): Date {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    let interval: number | undefined

    const start = () => {
      setNow(new Date())
      interval = window.setInterval(() => setNow(new Date()), intervalMs)
    }

    const offset = intervalMs - (Date.now() % intervalMs)
    const alignment = window.setTimeout(start, offset)

    return () => {
      window.clearTimeout(alignment)
      if (interval) window.clearInterval(interval)
    }
  }, [intervalMs])

  return now
}
