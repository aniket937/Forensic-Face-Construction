import type { CaseDraft } from './types'

/* ============================================================================
   Case registration validation.

   Kept apart from the form so it can be exercised without rendering, and so
   the same rules can later be asserted server-side without being rewritten.

   Deliberately permissive about format and strict about presence. An officer
   registering a case at 2 a.m. should not be argued with over how a location
   is punctuated, but a reconstruction with no witness attached to it is not a
   record anybody can act on.
   ========================================================================= */

export type CaseFieldErrors = Partial<Record<keyof CaseDraft, string>>

/** Fields the officer must supply before the intake can open. */
export const REQUIRED_FIELDS: (keyof CaseDraft)[] = [
  'title',
  'crimeType',
  'incidentDate',
  'incidentTime',
  'location',
  'policeStation',
  'witnessName',
  'witnessRelationship',
]

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/
const TIME_24H = /^\d{2}:\d{2}$/

/** `yyyy-mm-dd` for today, in local time rather than UTC. */
export function todayIso(now: Date = new Date()): string {
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function validateCase(draft: CaseDraft, now: Date = new Date()): CaseFieldErrors {
  const errors: CaseFieldErrors = {}

  if (!draft.title.trim()) {
    errors.title = 'Give the investigation a short title.'
  } else if (draft.title.trim().length < 4) {
    errors.title = 'Use at least four characters so the case is identifiable.'
  }

  if (!draft.crimeType) {
    errors.crimeType = 'Select the classification for this offence.'
  }

  if (!draft.incidentDate) {
    errors.incidentDate = 'Enter the date of the incident.'
  } else if (!ISO_DATE.test(draft.incidentDate)) {
    errors.incidentDate = 'Enter a valid date.'
  } else if (draft.incidentDate > todayIso(now)) {
    // A witness cannot describe something that has not happened.
    errors.incidentDate = 'The incident date cannot be in the future.'
  }

  if (!draft.incidentTime) {
    errors.incidentTime = 'Enter the approximate time of the incident.'
  } else if (!TIME_24H.test(draft.incidentTime)) {
    errors.incidentTime = 'Enter a valid time.'
  }

  if (!draft.location.trim()) {
    errors.location = 'Enter where the incident took place.'
  }

  if (!draft.policeStation.trim()) {
    errors.policeStation = 'Enter the station handling this investigation.'
  }

  if (!draft.witnessRelationship) {
    errors.witnessRelationship = 'Select how the witness relates to the incident.'
  }

  /* An anonymous witness has no name to record, so the field is only required
     when the account is attributed. */
  if (!draft.witnessName.trim() && draft.witnessRelationship !== 'anonymous') {
    errors.witnessName = 'Enter the witness name, or record the account as anonymous.'
  }

  return errors
}

export function isCaseValid(draft: CaseDraft, now: Date = new Date()): boolean {
  return Object.keys(validateCase(draft, now)).length === 0
}

/**
 * Case identifier for a new registration.
 *
 * `CASE-<year>-<sequence>`, continuing the session's numbering so a new case
 * sits alongside the ones already open rather than restarting at one.
 */
export function nextCaseId(existingIds: string[], now: Date = new Date()): string {
  const year = now.getFullYear()
  const prefix = `CASE-${year}-`

  const highest = existingIds
    .filter((id) => id.startsWith(prefix))
    .map((id) => Number(id.slice(prefix.length)))
    .filter((value) => Number.isFinite(value))
    .reduce((max, value) => Math.max(max, value), 0)

  return `${prefix}${String(highest + 1).padStart(4, '0')}`
}
