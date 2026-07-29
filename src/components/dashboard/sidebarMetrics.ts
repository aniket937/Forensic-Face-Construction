import { usePreferences } from '@/session/preferencesStore'

/* ============================================================================
   Sidebar metrics.

   The rail is fixed, so the content column has to reserve exactly the width
   the rail occupies. Both need the same two numbers, and they live here so
   they cannot fall out of step.
   ========================================================================= */

export const RAIL_WIDTH = 268
export const RAIL_WIDTH_COLLAPSED = 84

/** Width the main content column must reserve for the desktop rail. */
export function useRailWidth(): number {
  const { preferences } = usePreferences()
  return preferences.sidebarCollapsed ? RAIL_WIDTH_COLLAPSED : RAIL_WIDTH
}
