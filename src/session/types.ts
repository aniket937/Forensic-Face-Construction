/* ============================================================================
   Session domain types.

   These are the shapes the UI renders. When an investigative backend is
   introduced, these become the API response contracts - the components should
   not need to change.
   ========================================================================= */

export interface Officer {
  /** Warrant/badge identifier, e.g. `MH-4821`. */
  badgeId: string
  name: string
  rank: string
  station: string
  email: string
  /** Two-letter monogram for the avatar. */
  initials: string
}

export type ReconstructionStatus = 'draft' | 'review' | 'finalised'

export interface Reconstruction {
  id: string
  /** First Information Report reference the reconstruction belongs to. */
  caseRef: string
  /** How the subject is described on the case file. */
  subject: string
  witness: string
  createdAt: number
  status: ReconstructionStatus
  /**
   * Drives the procedural thumbnail. Two records with the same seed render the
   * same face, which is what makes the list stable across re-renders.
   */
  seed: number
  /** Share of the description the witness was able to supply, 0-1. */
  completeness: number
  /** Attribute summary lines, as shown on the reconstruction screen. */
  summary?: string[]
  /** The witness statement the reconstruction was built from. */
  description?: string
  /** Registered investigation this reconstruction belongs to. */
  caseId?: string
  caseTitle?: string
  /** Real generated / matched face preview asset ID, e.g. 'M-006'. */
  imageId?: string
  /** Direct URL to serve the face preview image, e.g. '/api/face-previews/M-006/file'. */
  imageUrl?: string
  /** Method used to match/generate the face, e.g. 'exact_alias' | 'attribute_similarity'. */
  matchMethod?: string
  /** Matching confidence score (0 - 1.0). */
  matchScore?: number
}

export type ActivityKind =
  | 'auth'
  | 'description'
  | 'reconstruction'
  | 'revision'
  | 'finalised'
  | 'removal'

export interface ActivityEvent {
  id: string
  at: number
  kind: ActivityKind
  title: string
  detail?: string
}

export const STATUS_LABEL: Record<ReconstructionStatus, string> = {
  draft: 'In progress',
  review: 'Awaiting review',
  finalised: 'Finalised',
}
