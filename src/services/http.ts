/* ============================================================================
   HTTP transport.

   A thin wrapper over `fetch` for the FastAPI backend that will sit behind
   this frontend:

       React + Vite  →  FastAPI  →  AI engine

   Nothing in the app calls this directly. Feature services own their own
   endpoints and expose a domain interface; this only handles the mechanics
   every one of them would otherwise repeat - base URL, JSON encoding, error
   normalisation and timeouts.
   ========================================================================= */

/** Empty in this phase: no backend is running, so no service uses it yet. */
export const API_BASE_URL: string = import.meta.env.VITE_API_BASE_URL ?? ''

export class ApiError extends Error {
  readonly status: number
  readonly detail: unknown

  constructor(message: string, status: number, detail?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.detail = detail
  }
}

export interface RequestOptions {
  signal?: AbortSignal
  /** Milliseconds before the request is abandoned. */
  timeoutMs?: number
}

const DEFAULT_TIMEOUT_MS = 20_000

async function request<TResponse>(
  path: string,
  init: RequestInit,
  options: RequestOptions = {},
): Promise<TResponse> {
  if (!API_BASE_URL) {
    throw new ApiError(
      'No API base URL is configured. Set VITE_API_BASE_URL to point at the FastAPI service.',
      0,
    )
  }

  // Compose the caller's signal with our own timeout, so either can abort.
  const controller = new AbortController()
  const timeout = window.setTimeout(
    () => controller.abort(),
    options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
  )
  options.signal?.addEventListener('abort', () => controller.abort(), { once: true })

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      signal: controller.signal,
      headers: { Accept: 'application/json', ...init.headers },
    })

    if (!response.ok) {
      // FastAPI reports validation and business errors as `{ detail: ... }`.
      const detail = await response.json().catch(() => undefined)
      throw new ApiError(
        typeof detail?.detail === 'string' ? detail.detail : response.statusText,
        response.status,
        detail,
      )
    }

    if (response.status === 204) return undefined as TResponse
    return (await response.json()) as TResponse
  } finally {
    window.clearTimeout(timeout)
  }
}

export const http = {
  get: <T>(path: string, options?: RequestOptions) =>
    request<T>(path, { method: 'GET' }, options),

  post: <T>(path: string, body: unknown, options?: RequestOptions) =>
    request<T>(
      path,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      },
      options,
    ),
}
