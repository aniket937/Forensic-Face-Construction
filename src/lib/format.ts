/* ============================================================================
   Formatting helpers.

   Centralised so the header clock, timeline stamps and record cards all speak
   in the same voice. Locale is left to the browser except where a fixed
   presentation matters (24-hour operational time).
   ========================================================================= */

const TIME_24H = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

const TIME_WITH_SECONDS = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
})

const LONG_DATE = new Intl.DateTimeFormat('en-GB', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

const SHORT_DATE = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: 'short',
})

/** Operational time, 24-hour. Duty logs never use AM/PM. */
export const formatTime = (value: Date | number) => TIME_24H.format(value)

export const formatTimeWithSeconds = (value: Date | number) =>
  TIME_WITH_SECONDS.format(value)

export const formatLongDate = (value: Date | number) => LONG_DATE.format(value)

export const formatShortDate = (value: Date | number) => SHORT_DATE.format(value)

/**
 * Coarse relative time - "12 min ago", "2 h ago". Deliberately low precision:
 * a duty log does not benefit from "1 minute and 43 seconds ago".
 */
export function formatRelative(from: number, now: number = Date.now()): string {
  const seconds = Math.max(0, Math.round((now - from) / 1000))

  if (seconds < 45) return 'just now'
  if (seconds < 90) return '1 min ago'

  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes} min ago`

  const hours = Math.floor(minutes / 60)
  const remainder = minutes % 60
  if (hours < 8) return remainder ? `${hours} h ${remainder} min ago` : `${hours} h ago`

  return formatTime(from)
}

/** Time-of-day greeting. Boundaries follow shift changeovers, not clock quarters. */
export function greetingFor(date: Date): string {
  const hour = date.getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  if (hour < 21) return 'Good evening'
  return 'Good evening'
}

/** Duty shift label, derived from the same boundaries as the greeting. */
export function shiftFor(date: Date): string {
  const hour = date.getHours()
  if (hour < 6) return 'Night shift'
  if (hour < 14) return 'Morning shift'
  if (hour < 22) return 'Evening shift'
  return 'Night shift'
}
