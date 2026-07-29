import {
  BrainCircuit,
  MessageSquareQuote,
  ScanFace,
  ShieldCheck,
  UserSearch,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

/* ============================================================================
   Sign-in screen content.

   The portal chain shown beside the credential form. It is the same pipeline
   the landing page explains, compressed to the five stages that matter to an
   officer about to start a shift.
   ========================================================================= */

export interface PortalStage {
  id: string
  title: string
  detail: string
  icon: LucideIcon
  /** Marks a stage that is not part of the current build. */
  planned?: boolean
}

export const PORTAL_STAGES: PortalStage[] = [
  {
    id: 'login',
    title: 'Officer Login',
    detail: 'Station credentials open an attributable session.',
    icon: ShieldCheck,
  },
  {
    id: 'description',
    title: 'Witness Description',
    detail: 'The account is captured by voice or entered by hand.',
    icon: MessageSquareQuote,
  },
  {
    id: 'reconstruction',
    title: 'Face Reconstruction',
    detail: 'Landmarks resolve into a likeness you can refine.',
    icon: ScanFace,
  },
  {
    id: 'investigation',
    title: 'Investigation',
    detail: 'The reconstruction attaches to the case and circulates.',
    icon: UserSearch,
  },
  {
    id: 'recognition',
    title: 'Future Recognition',
    detail: 'Records are stored ready for automated matching.',
    icon: BrainCircuit,
    planned: true,
  },
]
