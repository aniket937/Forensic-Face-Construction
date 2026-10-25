import { TRAIT_BY_ID } from './traits'
import type { TraitId } from './traits'
import type { ResolvedDescription } from './traitPrompt'

/* ============================================================================
   Reconstruction summary.

   Turns the resolved description back into the officer's language for the
   summary panel and the case record.

   Only attributes the officer actually stated are summarised. Listing an
   inferred default alongside real testimony would misrepresent the account,
   which matters more here than a tidy complete list.
   ========================================================================= */

/** Attributes worth surfacing first, in the order a summary should read. */
const HEADLINE_ORDER: TraitId[] = [
  'gender',
  'age',
  'ethnicity',
  'faceShape',
  'skinTone',
  'eyes',
  'eyeColour',
  'hairLength',
  'hairColour',
  'facialHair',
  'beard',
  'moustache',
  'nose',
  'jawline',
  'glasses',
]

export function summariseDescription(description: ResolvedDescription): string[] {
  const stated = new Set(description.statedFields)

  const ordered = [
    ...HEADLINE_ORDER.filter((id) => stated.has(id)),
    ...description.statedFields.filter((id) => !HEADLINE_ORDER.includes(id)),
  ]

  return ordered
    .filter((id) => id !== 'overallNotes')
    .map((id) => `${TRAIT_BY_ID[id].label}: ${description.resolved[id]}`)
}

/**
 * The one-line subject description a case record carries.
 *
 * Sex and age are stated only when the officer supplied them. A record that
 * asserts either from a default would be putting words in the witness's mouth.
 */
export function subjectLine(description: ResolvedDescription): string {
  const stated = new Set(description.statedFields)

  const gender = stated.has('gender') && description.resolved.gender ? description.resolved.gender.toLowerCase() : null
  const age = stated.has('age') ? description.resolved.age : null

  const who =
    gender && gender !== 'not stated' ? `Unidentified ${gender}` : 'Unidentified subject'

  return age ? `${who}, approx. ${age}` : `${who}, age not stated`
}
