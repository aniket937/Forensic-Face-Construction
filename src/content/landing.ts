import {
  Accessibility,
  AudioLines,
  BrainCircuit,
  Clock,
  Fingerprint,
  Layers,
  MessageSquareQuote,
  Mic,
  PenLine,
  PencilRuler,
  Radar,
  Rotate3d,
  ScanFace,
  Timer,
  UserSearch,
  Waypoints,
  Workflow,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

/* ============================================================================
   Landing page content.

   Copy is data, not markup. Sections iterate these arrays, so adding a
   capability or reordering the workflow is a content edit - never a layout
   rewrite. When the backend arrives, these shapes are what the API returns.
   ========================================================================= */

export interface NavLink {
  label: string
  href: string
}

export const NAV_LINKS: NavLink[] = [
  { label: 'Platform', href: '#platform' },
  { label: 'Capabilities', href: '#capabilities' },
  { label: 'Method', href: '#method' },
  { label: 'Vision', href: '#vision' },
]

/* -------------------------------------------------------------------------
   Section 2 - the reconstruction workflow
   ---------------------------------------------------------------------- */

export interface WorkflowStage {
  id: string
  index: string
  title: string
  detail: string
  icon: LucideIcon
  /** Shown in the stage's status strip - grounds each node in real practice. */
  meta: string
}

export const WORKFLOW_STAGES: WorkflowStage[] = [
  {
    id: 'witness',
    index: '01',
    title: 'Witness Intake',
    detail:
      'An officer opens a case file and records the account while the memory is still fresh. Nothing is transcribed by hand.',
    icon: MessageSquareQuote,
    meta: 'Case opened',
  },
  {
    id: 'description',
    index: '02',
    title: 'Description Capture',
    detail:
      'Spoken testimony is structured into facial attributes (jaw shape, brow line, nose profile), with the officer confirming each one.',
    icon: AudioLines,
    meta: 'Attributes confirmed',
  },
  {
    id: 'processing',
    index: '03',
    title: 'Attribute Processing',
    detail:
      'The system resolves the description into measurable landmark coordinates and flags anything the witness left uncertain.',
    icon: Waypoints,
    meta: 'Landmarks resolved',
  },
  {
    id: 'reconstruction',
    index: '04',
    title: 'Face Reconstruction',
    detail:
      'A likeness is generated from the landmark set. The officer refines individual features and the composite updates in place.',
    icon: ScanFace,
    meta: 'Composite generated',
  },
  {
    id: 'model',
    index: '05',
    title: 'Dimensional Review',
    detail:
      'The composite is examined from every angle, so the likeness holds up in profile and three-quarter view, not only head-on.',
    icon: Rotate3d,
    meta: 'Reviewed in the round',
  },
  {
    id: 'investigation',
    index: '06',
    title: 'Investigative Release',
    detail:
      'The finished reconstruction is attached to the case record and released to the officers who need it, with full provenance.',
    icon: UserSearch,
    meta: 'Released to case',
  },
]

/* -------------------------------------------------------------------------
   Section 3 - capabilities
   ---------------------------------------------------------------------- */

export interface Feature {
  id: string
  title: string
  description: string
  icon: LucideIcon
  /** Renders as a small status chip on the card. */
  status?: { label: string; tone: 'brass' | 'neutral' }
}

export const FEATURES: Feature[] = [
  {
    id: 'voice',
    title: 'Voice-Led Description',
    description:
      'Officers capture a witness account by speaking it. The interview stays a conversation instead of becoming a form-filling exercise.',
    icon: Mic,
  },
  {
    id: 'manual',
    title: 'Manual Attribute Entry',
    description:
      'Every feature can be set by hand: face shape, eye spacing, hairline, scarring. Voice and manual input write to the same record.',
    icon: PenLine,
  },
  {
    id: 'reconstruction',
    title: 'Dimensional Reconstruction',
    description:
      'The composite is built as a form, not a flat drawing, so investigators can view the likeness from any angle before release.',
    icon: Layers,
  },
  {
    id: 'recognition',
    title: 'Recognition-Ready Records',
    description:
      'Reconstructions are stored in a structured, comparable format, prepared for automated matching against records when that capability is authorised.',
    icon: BrainCircuit,
    status: { label: 'Planned', tone: 'neutral' },
  },
  {
    id: 'workflow',
    title: 'Case-Centred Workflow',
    description:
      'Reconstruction sits inside the case file rather than beside it. Every revision is attributable, timestamped and reversible.',
    icon: Workflow,
  },
  {
    id: 'responsive',
    title: 'Field-Ready Interface',
    description:
      'The same interface works at a station desk and on a tablet at the scene, without a reduced feature set on the smaller screen.',
    icon: Accessibility,
  },
]

/* -------------------------------------------------------------------------
   Section 4 - method comparison
   ---------------------------------------------------------------------- */

export interface MethodPoint {
  label: string
  traditional: string
  platform: string
}

export interface MethodTrack {
  id: string
  eyebrow: string
  title: string
  summary: string
  icon: LucideIcon
  points: string[]
}

export const METHOD_TRACKS: [MethodTrack, MethodTrack] = [
  {
    id: 'traditional',
    eyebrow: 'Established practice',
    title: 'The sketch artist',
    summary:
      'A trained artist interprets a spoken account into a drawing. The craft is genuine; the constraints are logistical.',
    icon: PencilRuler,
    points: [
      'An artist must be located and brought in, which can take days in a rural jurisdiction.',
      'The witness recalls the face once, and detail fades measurably with every hour that passes.',
      'Each revision means redrawing, so witnesses are reluctant to correct an artist mid-sketch.',
      'The result is a single flat view, held in one artist’s hand and difficult to circulate.',
    ],
  },
  {
    id: 'platform',
    eyebrow: 'This platform',
    title: 'Guided reconstruction',
    summary:
      'The officer already at the scene captures the account directly, and the likeness takes shape while the witness watches.',
    icon: Radar,
    points: [
      'Available at any station or in the field, the moment the witness is ready to speak.',
      'Capture begins within minutes of the account, while recall is at its most reliable.',
      'Corrections are immediate and non-destructive, so witnesses revise freely without hesitation.',
      'The output is a structured record: viewable from any angle, attached to the case, shared instantly.',
    ],
  },
]

export const METHOD_DELTAS: MethodPoint[] = [
  {
    label: 'Time to first likeness',
    traditional: 'Hours to days',
    platform: 'Same session',
  },
  {
    label: 'Revising a feature',
    traditional: 'Redraw required',
    platform: 'Adjust and re-render',
  },
  {
    label: 'Viewing angles',
    traditional: 'Single frontal view',
    platform: 'Full dimensional review',
  },
  {
    label: 'Case record',
    traditional: 'Scanned image',
    platform: 'Structured, auditable data',
  },
]

/* -------------------------------------------------------------------------
   Section 5 - vision
   ---------------------------------------------------------------------- */

export interface VisionPillar {
  id: string
  title: string
  body: string
  icon: LucideIcon
}

export const VISION_PILLARS: VisionPillar[] = [
  {
    id: 'recall',
    title: 'Recall has a half-life',
    body: 'The platform exists to close the gap between what a witness saw and what an investigation can act on, before that memory softens.',
    icon: Timer,
  },
  {
    id: 'identity',
    title: 'A likeness is evidence',
    body: 'Every reconstruction carries its own history: who described it, what changed, and when. A face that cannot be traced cannot be trusted.',
    icon: Fingerprint,
  },
  {
    id: 'judgement',
    title: 'The officer decides',
    body: 'The system proposes; an investigator confirms. Automated assistance will widen what can be searched, never who is accountable for the conclusion.',
    icon: Clock,
  },
]

/* -------------------------------------------------------------------------
   Footer
   ---------------------------------------------------------------------- */

export const APP_NAME = 'Forensic Face Reconstruction & Identification System'
export const APP_SHORT_NAME = 'FFRIS'
export const APP_VERSION = '1.0.0'
export const APP_BUILD = 'Frontend Preview'
