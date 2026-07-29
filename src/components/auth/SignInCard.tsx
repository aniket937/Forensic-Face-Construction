import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { AtSign, Check, LockKeyhole, ShieldCheck, TriangleAlert } from 'lucide-react'
import { cn } from '@/lib/cn'
import { Button } from '@/components/ui/Button'
import { TextField } from '@/components/ui/TextField'
import { Checkbox } from '@/components/ui/Checkbox'
import { Dialog } from '@/components/ui/Dialog'
import { Emblem } from '@/components/brand/Emblem'
import { useAuth, PASSWORD_MIN, REJECTED_PASSWORD, isValidEmail } from '@/session/authStore'
import { APP_SHORT_NAME } from '@/content/landing'
import { durations, easeEntrance, easeExit, easeStandard } from '@/lib/motion'

/* ============================================================================
   SignInCard

   The credential panel. Owns the complete authentication lifecycle:

     idle → submitting → (rejected → idle)  |  (granted → onAuthenticated)

   `granted` is a deliberate hold, not a delay for its own sake: an officer
   should see the system confirm the session before the interface changes under
   them. The parent decides what happens next.
   ========================================================================= */

type FormState = 'idle' | 'submitting' | 'rejected' | 'granted'

interface FieldErrors {
  email?: string
  password?: string
}

/**
 * How long "Access Granted" holds before the parent navigates - enough for the
 * ring to draw and the tick to land, and no longer.
 */
const GRANTED_HOLD_MS = 950

export interface SignInCardProps {
  onAuthenticated: () => void
}

export function SignInCard({ onAuthenticated }: SignInCardProps) {
  const { signIn, rememberedEmail } = useAuth()
  const prefersReduced = useReducedMotion()

  const [email, setEmail] = useState(rememberedEmail ?? '')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(Boolean(rememberedEmail))

  const [errors, setErrors] = useState<FieldErrors>({})
  const [formState, setFormState] = useState<FormState>('idle')
  const [rejection, setRejection] = useState<string | null>(null)
  const [recoveryOpen, setRecoveryOpen] = useState(false)

  const emailRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)

  const busy = formState === 'submitting'
  const granted = formState === 'granted'

  /* Hold the granted state, then hand control back to the page. */
  useEffect(() => {
    if (!granted) return
    const timer = window.setTimeout(onAuthenticated, GRANTED_HOLD_MS)
    return () => window.clearTimeout(timer)
  }, [granted, onAuthenticated])

  /* Return the button to rest after a rejection so the officer can retry. */
  useEffect(() => {
    if (formState !== 'rejected') return
    const timer = window.setTimeout(() => setFormState('idle'), 2400)
    return () => window.clearTimeout(timer)
  }, [formState])

  const validate = (): FieldErrors => {
    const next: FieldErrors = {}

    if (!email.trim()) {
      next.email = 'Enter your official email address.'
    } else if (!isValidEmail(email)) {
      next.email = 'That does not look like a valid email address.'
    }

    if (!password) {
      next.password = 'Enter your passphrase.'
    } else if (password.length < PASSWORD_MIN) {
      next.password = `Passphrases are at least ${PASSWORD_MIN} characters.`
    }

    return next
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (busy || granted) return

    const nextErrors = validate()
    setErrors(nextErrors)
    setRejection(null)

    if (nextErrors.email) {
      emailRef.current?.focus()
      return
    }
    if (nextErrors.password) {
      passwordRef.current?.focus()
      return
    }

    setFormState('submitting')

    const result = await signIn({ email, password, remember })

    if (result.ok) {
      setFormState('granted')
    } else {
      setFormState('rejected')
      setRejection(result.reason)
      passwordRef.current?.focus()
    }
  }

  const clearFieldError = (key: keyof FieldErrors) => {
    setErrors((current) => (current[key] ? { ...current, [key]: undefined } : current))
    if (rejection) setRejection(null)
  }

  return (
    <>
      <motion.div
        /* The whole card shakes on rejection - one clear, physical "no" that
           needs no reading. Suppressed under reduced motion, where the error
           card and the button's error state already carry the message. */
        animate={
          formState === 'rejected' && !prefersReduced
            ? { x: [0, -9, 8, -6, 4, 0] }
            : { x: 0 }
        }
        transition={{ duration: 0.42, ease: easeStandard }}
        className={cn(
          'surface-glass-solid relative w-full max-w-[26.5rem] overflow-hidden',
          'rounded-panel shadow-lift',
        )}
      >
        {/* Top rim light */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-10 top-0 h-px bg-linear-to-r from-transparent via-brass-300/40 to-transparent"
        />

        <div className="p-8 sm:p-9">
          {/* ---- Header ---- */}
          <header className="flex flex-col items-center text-center">
            <span
              className={cn(
                'relative grid size-14 place-items-center rounded-2xl',
                'bg-ember-800/50 text-brass-400 ring-1 ring-brass-300/18 ring-inset',
              )}
            >
              <Emblem size={26} animated />
            </span>

            <h2 className="mt-5 text-[1.125rem] font-medium tracking-[-0.015em] text-parchment">
              {APP_SHORT_NAME} Investigation Portal
            </h2>

            <p className="mt-2 flex items-center gap-1.5 text-[0.6875rem] font-medium tracking-[0.16em] text-brass-500/85 uppercase">
              <ShieldCheck size={12} strokeWidth={2.1} aria-hidden />
              Authorised Personnel Only
            </p>
          </header>

          <div className="hairline my-7" />

          {/* ---- Form ---- */}
          <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
            <TextField
              ref={emailRef}
              label="Officer email"
              icon={AtSign}
              type="email"
              name="email"
              autoComplete="username"
              spellCheck={false}
              value={email}
              error={errors.email}
              disabled={busy || granted}
              onChange={(event) => {
                setEmail(event.target.value)
                clearFieldError('email')
              }}
            />

            <TextField
              ref={passwordRef}
              label="Passphrase"
              icon={LockKeyhole}
              type="password"
              name="password"
              autoComplete="current-password"
              revealable
              value={password}
              error={errors.password}
              disabled={busy || granted}
              onChange={(event) => {
                setPassword(event.target.value)
                clearFieldError('password')
              }}
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <Checkbox
                label="Remember this officer"
                checked={remember}
                disabled={busy || granted}
                onChange={(event) => setRemember(event.target.checked)}
              />

              <button
                type="button"
                onClick={() => setRecoveryOpen(true)}
                className={cn(
                  'rounded-md text-[0.8125rem] text-brass-500',
                  'transition-colors duration-[var(--duration-normal)] hover:text-brass-300',
                  'focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-brass-500',
                )}
              >
                Forgot passphrase?
              </button>
            </div>

            <AnimatePresence>
              {rejection && (
                <motion.div
                  role="alert"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: durations.normal, ease: easeEntrance }}
                  className="overflow-hidden"
                >
                  <div
                    className={cn(
                      'flex items-start gap-3 rounded-2xl border border-alert/28',
                      'bg-alert/[0.07] px-4 py-3.5',
                    )}
                  >
                    <span
                      aria-hidden
                      className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-alert/15 text-alert"
                    >
                      <TriangleAlert size={12} strokeWidth={2.3} />
                    </span>

                    <div className="min-w-0">
                      <p className="text-[0.8125rem] font-medium text-alert">
                        Access denied
                      </p>
                      <p className="mt-1 text-[0.8125rem] leading-relaxed text-parchment-mute">
                        {rejection}
                      </p>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <Button
              type="submit"
              size="lg"
              fullWidth
              className="mt-1"
              status={
                busy ? 'loading' : formState === 'rejected' ? 'error' : granted ? 'success' : 'idle'
              }
              loadingLabel="Authenticating officer…"
              disabled={granted}
            >
              {granted ? 'Access granted' : 'Sign in'}
            </Button>
          </form>

          <p className="mt-6 text-center text-[0.75rem] leading-relaxed text-parchment-faint">
            <span className="font-medium text-parchment-mute">Preview build.</span> No
            identity service is connected - any valid address with a{' '}
            {PASSWORD_MIN}-character passphrase signs in. Use{' '}
            <code className="font-mono text-brass-500">{REJECTED_PASSWORD}</code> as the
            passphrase to see a rejected attempt.
          </p>
        </div>

        {/* ---- Granted overlay ---- */}
        <AnimatePresence>
          {granted && <GrantedOverlay />}
        </AnimatePresence>
      </motion.div>

      <Dialog
        open={recoveryOpen}
        onClose={() => setRecoveryOpen(false)}
        title="Recovering access"
        description="Passphrase resets are not handled inside the portal."
        footer={
          <Button variant="secondary" onClick={() => setRecoveryOpen(false)}>
            Understood
          </Button>
        }
      >
        <div className="flex flex-col gap-4">
          <p>
            Investigation portal credentials are issued and reset by your station's
            systems administrator, against your warrant card. The portal deliberately
            has no self-service reset: an account that can be recovered from the login
            screen can be recovered by whoever is standing at it.
          </p>
          <p>
            Contact your station administrator with your badge number. If your account
            has been locked after repeated failed attempts, it stays locked until an
            administrator clears it in person.
          </p>
        </div>
      </Dialog>
    </>
  )
}

/* -------------------------------------------------------------------------
   GrantedOverlay

   Covers the card while the session opens. The ring draws itself, the tick
   strokes on, and the card is inert underneath - there is nothing left to
   interact with, so nothing should look interactive.
   ---------------------------------------------------------------------- */

function GrantedOverlay() {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.2, ease: easeExit } }}
      transition={{ duration: durations.normal, ease: easeEntrance }}
      className="absolute inset-0 grid place-items-center bg-void/88 backdrop-blur-md"
      role="status"
      aria-live="assertive"
    >
      <div className="flex flex-col items-center">
        <div className="relative grid size-20 place-items-center">
          <svg viewBox="0 0 80 80" className="absolute inset-0 size-full" fill="none" aria-hidden>
            <circle cx="40" cy="40" r="36" stroke="rgb(34 197 94 / 0.18)" strokeWidth="2" />
            <motion.circle
              cx="40"
              cy="40"
              r="36"
              stroke="var(--color-verified)"
              strokeWidth="2"
              strokeLinecap="round"
              transform="rotate(-90 40 40)"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.62, ease: easeEntrance }}
            />
          </svg>

          <motion.span
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.34, type: 'spring', stiffness: 380, damping: 20 }}
            className="text-verified"
          >
            <Check size={30} strokeWidth={2.2} aria-hidden />
          </motion.span>
        </div>

        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.42, duration: durations.normal, ease: easeEntrance }}
          className="mt-6 text-[1.0625rem] font-medium text-parchment"
        >
          Access granted
        </motion.p>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.55, duration: durations.normal }}
          className="mt-1.5 text-[0.8125rem] text-parchment-mute"
        >
          Opening investigation portal…
        </motion.p>
      </div>
    </motion.div>
  )
}
