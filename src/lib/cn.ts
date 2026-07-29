/**
 * Conditional className joiner.
 *
 * Deliberately dependency-free: we only ever need truthy filtering and
 * flattening, not the conflict resolution `tailwind-merge` provides, because
 * component variants here are built from mutually exclusive lookup maps rather
 * than by overriding one utility with another.
 */
export type ClassValue = string | number | false | null | undefined | ClassValue[]

export function cn(...values: ClassValue[]): string {
  let out = ''

  for (const value of values) {
    if (!value && value !== 0) continue

    const part = Array.isArray(value) ? cn(...value) : String(value)
    if (!part) continue

    out = out ? `${out} ${part}` : part
  }

  return out
}
