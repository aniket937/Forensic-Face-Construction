/* ============================================================================
   Session storage helpers.

   `sessionStorage`, never `localStorage`: the session identity and interface
   preferences live for as long as the tab does and are gone when it closes.
   That is the correct default for a portal an officer may open on a shared
   station machine, and it keeps the stated data-handling policy true.

   Every access is guarded - storage throws in private-browsing modes and when
   a quota is exceeded, and a failed preference write must never take the page
   down with it.
   ========================================================================= */

export function readSession<T>(key: string): T | null {
  try {
    const raw = window.sessionStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

export function writeSession(key: string, value: unknown): void {
  try {
    window.sessionStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Storage unavailable or full - the in-memory state remains authoritative.
  }
}

export function clearSession(key: string): void {
  try {
    window.sessionStorage.removeItem(key)
  } catch {
    // Nothing to do; the caller has already cleared its own state.
  }
}
