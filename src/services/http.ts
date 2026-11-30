/* ============================================================================
   HTTP transport.

   A thin wrapper over `fetch` for the FastAPI backend that sits behind
   this frontend:

       React + Vite  →  FastAPI  →  AI engine / MongoDB

   Handles base URL resolution, JSON encoding, error normalization,
   and configurable timeouts.
   ========================================================================= */

export const API_BASE_URL: string =
  import.meta.env.VITE_API_BASE_URL !== undefined
    ? import.meta.env.VITE_API_BASE_URL
    : ''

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

const DEFAULT_TIMEOUT_MS = 30_000

async function request<TResponse>(
  path: string,
  init: RequestInit,
  options: RequestOptions = {},
): Promise<TResponse> {
  const baseUrl = API_BASE_URL || ''

  // Compose the caller's signal with our own timeout, so either can abort.
  const controller = new AbortController()
  const timeout = window.setTimeout(
    () => controller.abort(),
    options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
  )
  options.signal?.addEventListener('abort', () => controller.abort(), { once: true })

  try {
    const response = await fetch(`${baseUrl}${path}`, {
      ...init,
      signal: controller.signal,
      headers: { Accept: 'application/json', ...init.headers },
    })

    if (!response.ok) {
      // FastAPI reports validation and business errors as `{ detail: ... }`.
      const detail = await response.json().catch(() => undefined)
      let message = response.statusText
      if (typeof detail?.detail === 'string') {
        message = detail.detail
      } else if (Array.isArray(detail?.detail) && detail.detail.length > 0) {
        message = detail.detail.map((d: { msg?: string }) => d.msg ?? '').filter(Boolean).join(', ')
      }
      throw new ApiError(message || 'Request failed', response.status, detail)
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

  post: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>(
      path,
      {
        method: 'POST',
        headers: body !== undefined ? { 'Content-Type': 'application/json' } : {},
        body: body !== undefined ? JSON.stringify(body) : undefined,
      },
      options,
    ),

  patch: <T>(path: string, body: unknown, options?: RequestOptions) =>
    request<T>(
      path,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      },
      options,
    ),

  delete: <T>(path: string, options?: RequestOptions) =>
    request<T>(path, { method: 'DELETE' }, options),
}
