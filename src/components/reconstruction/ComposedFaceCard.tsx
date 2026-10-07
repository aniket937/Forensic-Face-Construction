import { useEffect, useState } from 'react'

/* ============================================================================
   ComposedFaceCard

   Shows the randomly composed 2D line-art face produced by
   ``ml/compose_face.py``. The card fetches ``GET /api/compose-face`` when it
   mounts and is keyed on the reconstruction's seed by its parent, so every
   completed generation produces a fresh random face.

   This is a demo wiring: the composed face is independent of the trait values
   the officer entered.
   ========================================================================= */

export function ComposedFaceCard({ runKey }: { runKey: string | number }) {
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [src, setSrc] = useState<string | null>(null)

  useEffect(() => {
    let url: string | null = null
    let cancelled = false

    async function fetchFace() {
      try {
        const res = await fetch(`/api/compose-face?t=${Date.now()}`)
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const blob = await res.blob()
        if (cancelled) return
        url = URL.createObjectURL(blob)
        setSrc(url)
        setState('ready')
      } catch {
        if (!cancelled) setState('error')
      }
    }

    setState('loading')
    fetchFace()
    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [runKey])

  return (
    <div className="surface-glass rounded-panel p-5">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-[0.875rem] font-medium tracking-[-0.015em] text-parchment">
          Random sketch composite
        </h2>
        <span className="text-[0.625rem] tracking-[0.14em] text-parchment-faint uppercase">
          Demo. Not your trait values
        </span>
      </div>

      <div className="mt-4 grid min-h-56 place-items-center rounded-xl border border-brass-300/12 bg-white p-4">
        {state === 'loading' && (
          <p className="text-[0.8125rem] text-parchment-dim" role="status">
            Composing face…
          </p>
        )}
        {state === 'ready' && src && (
          <img
            src={src}
            alt="Random composed line-art face (demo)"
            className="max-h-[24rem] w-auto"
          />
        )}
        {state === 'error' && (
          <p
            role="alert"
            className="max-w-sm text-center text-[0.8125rem] text-parchment-mute"
          >
            The composed face could not be generated. Is the ML Python
            environment available? Try restarting the dev server with
            <span className="font-mono text-parchment-dim"> ML_PYTHON</span> set.
          </p>
        )}
      </div>
    </div>
  )
}
