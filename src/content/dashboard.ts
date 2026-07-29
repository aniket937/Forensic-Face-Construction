import {
  BrainCircuit,
  Fingerprint,
  FolderPlus,
  LayoutDashboard,
  ScanFace,
  Settings,
  UserSearch,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

/* ============================================================================
   Dashboard navigation and copy.

   The nav model is shared by the sidebar, the mobile drawer and the command
   palette - three surfaces, one source of truth, so a new destination appears
   in all of them at once.
   ========================================================================= */

export interface NavItem {
  id: string
  label: string
  /** Spoken description used by the command palette and collapsed tooltips. */
  description: string
  to: string
  icon: LucideIcon
  /** Matches nested routes, e.g. `/dashboard` should not stay active on
      `/dashboard/settings`. Only the index route needs `end`. */
  end?: boolean
}

export const NAV_ITEMS: NavItem[] = [
  {
    id: 'overview',
    label: 'Dashboard',
    description: 'Shift overview, statistics and recent activity',
    to: '/dashboard',
    icon: LayoutDashboard,
    end: true,
  },
  {
    id: 'investigation',
    label: 'New Investigation',
    description: 'Register a case, then capture the witness account',
    to: '/dashboard/case',
    icon: FolderPlus,
  },
  {
    id: 'faces',
    label: 'Generated Faces',
    description: 'Every reconstruction produced this session',
    to: '/dashboard/faces',
    icon: ScanFace,
  },
  {
    id: 'settings',
    label: 'Settings',
    description: 'Interface preferences and session details',
    to: '/dashboard/settings',
    icon: Settings,
  },
]

/* -------------------------------------------------------------------------
   Quick actions - the three things an officer opens the portal to do.
   ---------------------------------------------------------------------- */

export interface QuickAction {
  id: string
  label: string
  description: string
  to: string
  icon: LucideIcon
  /** The single most prominent action on the page. */
  primary?: boolean
}

export const QUICK_ACTIONS: QuickAction[] = [
  {
    id: 'investigation',
    label: 'New Investigation',
    description:
      'Register the case, then capture the witness account by voice or by hand while recall is fresh.',
    to: '/dashboard/case',
    icon: FolderPlus,
    primary: true,
  },
  {
    id: 'faces',
    label: 'Generated Faces',
    description:
      'Review, refine and finalise the reconstructions produced during this shift.',
    to: '/dashboard/faces',
    icon: ScanFace,
  },
  {
    id: 'settings',
    label: 'Settings',
    description:
      'Adjust the interface, check session details, and review how data is handled.',
    to: '/dashboard/settings',
    icon: Settings,
  },
]

/* -------------------------------------------------------------------------
   Statistic descriptors. Values are computed from live session state; only
   the presentation lives here.
   ---------------------------------------------------------------------- */

export interface StatDescriptor {
  id: string
  label: string
  icon: LucideIcon
  /** Sentence beneath the figure. Receives the computed value. */
  caption: (value: number) => string
}

export const STAT_DESCRIPTORS: StatDescriptor[] = [
  {
    id: 'generated',
    label: 'Generated faces',
    icon: ScanFace,
    caption: (value) => (value === 1 ? '1 reconstruction on file' : `${value} reconstructions on file`),
  },
  {
    id: 'investigations',
    label: "Today's investigations",
    icon: UserSearch,
    caption: (value) => (value === 1 ? '1 case reference active' : `${value} case references active`),
  },
  {
    id: 'correctionsPending',
    label: 'Corrections pending',
    icon: Fingerprint,
    caption: (value) =>
      value === 0 ? 'Nothing awaiting review' : `${value} awaiting officer review`,
  },
  {
    id: 'completed',
    label: 'Completed sessions',
    icon: BrainCircuit,
    caption: (value) =>
      value === 0 ? 'None finalised yet' : `${value} attached to case files`,
  },
]
