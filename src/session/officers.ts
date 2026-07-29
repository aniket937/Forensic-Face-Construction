import type { Officer } from './types'

/* ============================================================================
   Officer directory.

   Stands in for the personnel service. `resolveOfficer` always returns a
   plausible officer, so any email typed at the sign-in screen produces a
   coherent identity rather than a blank profile - the dashboard is then
   demonstrable without seeding a fixed fake user.
   ========================================================================= */

/** Deterministic 32-bit hash. Same email always yields the same badge. */
function hash(value: string): number {
  let h = 2166136261
  for (let i = 0; i < value.length; i += 1) {
    h ^= value.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

const STATIONS = [
  'Central Investigation Bureau',
  'District Crime Branch',
  'Metropolitan Detective Unit',
  'State Forensic Division',
]

const RANKS = ['Inspector', 'Sub-Inspector', 'Deputy Superintendent']

/** Officers with a fixed profile, so demonstrations can be repeatable. */
const DIRECTORY: Record<string, Omit<Officer, 'email' | 'initials'>> = {
  'rajesh.sharma': {
    badgeId: 'MH-4821',
    name: 'Rajesh Sharma',
    rank: 'Inspector',
    station: 'Central Investigation Bureau',
  },
  'anita.desai': {
    badgeId: 'MH-3307',
    name: 'Anita Desai',
    rank: 'Deputy Superintendent',
    station: 'State Forensic Division',
  },
}

function toTitleCase(value: string): string {
  return value
    .split(/[\s._-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(' ')
}

function initialsFor(name: string): string {
  const parts = name.split(' ').filter(Boolean)
  if (parts.length === 0) return 'OF'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

/**
 * Maps an email address to an officer profile.
 *
 * Known addresses return their directory entry; anything else is derived from
 * the local part, with a badge, rank and station chosen deterministically from
 * a hash so the same address always resolves to the same person.
 */
export function resolveOfficer(email: string): Officer {
  const normalised = email.trim().toLowerCase()
  const localPart = normalised.split('@')[0] ?? ''

  const known = DIRECTORY[localPart]
  if (known) {
    return { ...known, email: normalised, initials: initialsFor(known.name) }
  }

  const seed = hash(normalised)
  const name = toTitleCase(localPart) || 'Duty Officer'

  const letters = String.fromCharCode(
    65 + (seed % 26),
    65 + ((seed >>> 5) % 26),
  )
  const digits = String(1000 + (seed % 9000))

  return {
    badgeId: `${letters}-${digits}`,
    name,
    rank: RANKS[(seed >>> 11) % RANKS.length],
    station: STATIONS[(seed >>> 17) % STATIONS.length],
    email: normalised,
    initials: initialsFor(name),
  }
}
