import { useCallback, useEffect, useRef, useState } from 'react'

/* ============================================================================
   useDictation

   Voice capture targeted at a single field at a time.

   The structured form has no paragraph for speech to write into, so dictation
   is bound to whichever attribute the officer is recording: they tap the
   microphone on "Face shape", say "oval", and that field fills. The
   description stays a set of labelled attributes however it was entered.

   Uses the browser's Web Speech API directly. No external service, no key,
   and nothing leaves the device beyond whatever the browser's own engine does.
   The API is still vendor-prefixed and absent from TypeScript's DOM library,
   so the minimum surface used is declared here rather than pulling in a types
   package for four methods.
   ========================================================================= */

interface RecognitionAlternative {
  transcript: string
}

interface RecognitionResult {
  readonly isFinal: boolean
  readonly length: number
  [index: number]: RecognitionAlternative
}

interface RecognitionEvent extends Event {
  readonly resultIndex: number
  readonly results: {
    readonly length: number
    [index: number]: RecognitionResult
  }
}

interface RecognitionErrorEvent extends Event {
  readonly error: string
}

interface SpeechRecognitionLike {
  lang: string
  continuous: boolean
  interimResults: boolean
  maxAlternatives: number
  start(): void
  stop(): void
  abort(): void
  onresult: ((event: RecognitionEvent) => void) | null
  onerror: ((event: RecognitionErrorEvent) => void) | null
  onend: (() => void) | null
}

type RecognitionConstructor = new () => SpeechRecognitionLike

function getConstructor(): RecognitionConstructor | null {
  if (typeof window === 'undefined') return null
  const candidate = window as unknown as {
    SpeechRecognition?: RecognitionConstructor
    webkitSpeechRecognition?: RecognitionConstructor
  }
  return candidate.SpeechRecognition ?? candidate.webkitSpeechRecognition ?? null
}

const ERROR_MESSAGE: Record<string, string> = {
  'not-allowed':
    'Microphone access was blocked. Allow it from the browser address bar, then try again.',
  'service-not-allowed': 'Speech recognition was blocked by the browser or the device.',
  'no-speech': 'Nothing was picked up. Check the microphone and try again.',
  'audio-capture': 'No microphone was found on this device.',
  network: 'Speech recognition needs a network connection and could not reach it.',
  aborted: '',
}

export interface DictationOptions {
  /** Receives the field and its complete value, base text included. */
  onResult: (field: string, value: string) => void
  lang?: string
}

export interface DictationState {
  /** False where the browser has no Web Speech API. Firefox, most notably. */
  supported: boolean
  /** The field currently being dictated into, or null. */
  activeField: string | null
  /** The phrase still being resolved, for the field being dictated. */
  interim: string
  error: string | null
  /**
   * Begins dictation for a field.
   *
   * `baseValue` is what the field already contains. Speech is appended to it,
   * so dictating into a partly-typed field extends rather than replaces it.
   * `continuous` keeps the session open across pauses, for long-form notes.
   */
  start: (field: string, baseValue: string, continuous?: boolean) => void
  stop: () => void
}

export function useDictation({ onResult, lang = 'en-IN' }: DictationOptions): DictationState {
  const [supported] = useState(() => getConstructor() !== null)
  const [activeField, setActiveField] = useState<string | null>(null)
  const [interim, setInterim] = useState('')
  const [error, setError] = useState<string | null>(null)

  const recognition = useRef<SpeechRecognitionLike | null>(null)

  /* Session state lives in a ref: the recognition callbacks are bound once and
     must see current values without the instance being rebuilt mid-utterance. */
  const session = useRef({
    field: null as string | null,
    base: '',
    spoken: '',
    continuous: false,
    stoppedByUser: false,
  })

  /* `onResult` is kept in a ref so a caller passing an inline closure does not
     tear down and rebuild the recogniser on every render. */
  const handler = useRef(onResult)
  useEffect(() => {
    handler.current = onResult
  }, [onResult])

  useEffect(() => {
    const Constructor = getConstructor()
    if (!Constructor) return

    const instance = new Constructor()
    instance.lang = lang
    instance.interimResults = true
    instance.maxAlternatives = 1

    instance.onresult = (event) => {
      let committed = ''
      let pending = ''

      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i]
        const text = result[0]?.transcript ?? ''
        if (result.isFinal) committed += text
        else pending += text
      }

      const state = session.current
      if (!state.field) return

      if (committed) {
        state.spoken = `${state.spoken} ${committed}`.trim()
        handler.current(state.field, join(state.base, state.spoken))
      }

      setInterim(pending.trim())
    }

    instance.onerror = (event) => {
      const message = ERROR_MESSAGE[event.error] ?? 'Speech recognition stopped unexpectedly.'
      if (message) setError(message)

      // A permission failure will not recover on restart.
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        session.current.stoppedByUser = true
        session.current.field = null
        setActiveField(null)
      }
    }

    instance.onend = () => {
      const state = session.current

      /* Chrome ends a session on its own after a pause. For long-form notes
         that would cut the officer off mid-sentence, so restart; for a short
         attribute, ending on the pause is the desired behaviour. */
      if (state.continuous && !state.stoppedByUser && state.field) {
        try {
          instance.start()
          return
        } catch {
          // Fall through and close the session.
        }
      }

      state.field = null
      setActiveField(null)
      setInterim('')
    }

    recognition.current = instance

    return () => {
      session.current.stoppedByUser = true
      instance.onresult = null
      instance.onerror = null
      instance.onend = null
      try {
        instance.abort()
      } catch {
        // Already stopped.
      }
      recognition.current = null
    }
  }, [lang])

  const start = useCallback((field: string, baseValue: string, continuous = false) => {
    const instance = recognition.current
    if (!instance) return

    setError(null)
    setInterim('')

    // Close any session already running before opening the next.
    if (session.current.field && session.current.field !== field) {
      session.current.stoppedByUser = true
      try {
        instance.stop()
      } catch {
        // Already stopped.
      }
    }

    session.current = {
      field,
      base: baseValue.trim(),
      spoken: '',
      continuous,
      stoppedByUser: false,
    }

    instance.continuous = continuous
    setActiveField(field)

    try {
      instance.start()
    } catch {
      // `start` throws if the engine is still winding down from the previous
      // session; the next tap succeeds.
    }
  }, [])

  const stop = useCallback(() => {
    const instance = recognition.current
    session.current.stoppedByUser = true
    session.current.field = null
    setActiveField(null)
    setInterim('')

    if (!instance) return
    try {
      instance.stop()
    } catch {
      // Already stopped.
    }
  }, [])

  return { supported, activeField, interim, error, start, stop }
}

/** Appends dictated speech to whatever the field already held. */
function join(base: string, spoken: string): string {
  if (!base) return spoken
  if (!spoken) return base
  return `${base} ${spoken}`
}
