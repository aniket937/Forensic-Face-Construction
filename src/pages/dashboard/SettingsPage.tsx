import { useState } from 'react'
import { LogOut, RotateCcw, ShieldCheck } from 'lucide-react'
import { cn } from '@/lib/cn'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Toggle } from '@/components/ui/Toggle'
import { Dialog } from '@/components/ui/Dialog'
import { StatusPill } from '@/components/ui/StatusPill'
import { Reveal } from '@/components/ui/Reveal'
import { PageHeading } from '@/components/dashboard/PageHeading'
import { OfficerAvatar } from '@/components/dashboard/OfficerAvatar'
import { SignOutDialog } from '@/components/dashboard/SignOutDialog'
import { useAuth } from '@/session/authStore'
import { usePreferences } from '@/session/preferencesStore'
import { useNavigate } from 'react-router-dom'
import { APP_BUILD, APP_VERSION } from '@/content/landing'

/* ============================================================================
   SettingsPage

   Officer profile, the handful of interface preferences that genuinely change
   how the portal behaves, and a plain statement of what this build does with
   data.

   Every switch here takes effect immediately and is real - there are no
   settings that store a value nothing reads.
   ========================================================================= */

export default function SettingsPage() {
  const { officer } = useAuth()
  const { preferences, setPreference, reset } = usePreferences()
  const navigate = useNavigate()

  const [signOutOpen, setSignOutOpen] = useState(false)
  const [handlingOpen, setHandlingOpen] = useState(false)

  if (!officer) return null

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-9">
      <PageHeading
        eyebrow="Portal"
        title="Settings"
        lede="Interface preferences and session details. Everything here is scoped to this tab and resets when the session ends."
      />

      {/* ---- Officer ---- */}
      <Reveal distance={16}>
        <Card tone="glass" padding="none" className="p-6 sm:p-7">
          <div className="flex flex-wrap items-center gap-5">
            <OfficerAvatar officer={officer} size="lg" />

            <div className="min-w-0 flex-1">
              <h2 className="text-[1.0625rem] font-medium text-parchment">
                {officer.rank} {officer.name}
              </h2>
              <p className="mt-1 text-[0.875rem] text-parchment-mute">{officer.station}</p>
            </div>

            <StatusPill tone="verified" icon={ShieldCheck}>
              Session active
            </StatusPill>
          </div>

          <div className="hairline my-6" />

          <dl className="grid gap-5 sm:grid-cols-3">
            <Detail term="Badge number" detail={officer.badgeId} mono />
            <Detail term="Email" detail={officer.email} />
            <Detail term="Build" detail={`v${APP_VERSION} · ${APP_BUILD}`} />
          </dl>
        </Card>
      </Reveal>

      {/* ---- Interface ---- */}
      <Reveal distance={16} delay={0.06}>
        <Card tone="glass" padding="none" className="p-6 sm:p-7">
          <SectionTitle
            title="Interface"
            detail="Applies immediately, for this tab only."
          />

          <div className="mt-6 flex flex-col gap-6">
            <Toggle
              label="Collapse the sidebar"
              description="Show icons only, freeing horizontal space on smaller laptops."
              checked={preferences.sidebarCollapsed}
              onChange={(value) => setPreference('sidebarCollapsed', value)}
            />

            <div className="hairline" />

            <Toggle
              label="Show seconds on the clock"
              description="Useful when timestamping a statement. Off by default - a ticking seconds field draws the eye."
              checked={preferences.showSeconds}
              onChange={(value) => setPreference('showSeconds', value)}
            />

            <div className="hairline" />

            <Toggle
              label="Reduce motion"
              description="Removes movement from transitions and background effects. Your device setting is already honoured; this forces it on regardless."
              checked={preferences.motion === 'reduced'}
              onChange={(value) => setPreference('motion', value ? 'reduced' : 'system')}
            />
          </div>

          <div className="mt-7 flex justify-end">
            <Button size="sm" variant="ghost" icon={RotateCcw} onClick={reset}>
              Restore defaults
            </Button>
          </div>
        </Card>
      </Reveal>

      {/* ---- Data and session ---- */}
      <Reveal distance={16} delay={0.12}>
        <Card tone="glass" padding="none" className="p-6 sm:p-7">
          <SectionTitle
            title="Data and session"
            detail="What this build holds, and where it holds it."
          />

          <p className="mt-5 text-[0.875rem] leading-relaxed text-parchment-mute">
            This is a frontend preview. No investigative backend is connected, nothing
            you enter is transmitted, and every reconstruction in this session is held
            in the tab and discarded when you sign out or close it.
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <Button size="sm" variant="secondary" onClick={() => setHandlingOpen(true)}>
              Read data handling
            </Button>

            <Button
              size="sm"
              variant="ghost"
              icon={LogOut}
              onClick={() => setSignOutOpen(true)}
              className="text-parchment-mute hover:bg-alert/10 hover:text-alert"
            >
              End session
            </Button>
          </div>
        </Card>
      </Reveal>

      <Dialog
        open={handlingOpen}
        onClose={() => setHandlingOpen(false)}
        title="Data handling"
        description="What this preview build does - and does not - do with information."
        size="lg"
        footer={
          <Button variant="secondary" onClick={() => setHandlingOpen(false)}>
            Close
          </Button>
        }
      >
        <div className="flex flex-col gap-4">
          <p>
            This is a frontend preview. It runs entirely in your browser. There is no
            server, no database and no analytics endpoint behind it, and nothing you
            enter is transmitted anywhere.
          </p>
          <p>
            Your session identity and interface preferences are held in the tab's
            session storage so a refresh does not sign you out. Both are cleared when
            the tab closes. Reconstructions and the duty log are held in page memory
            only and are never written to storage.
          </p>
          <p>
            When this interface is connected to a live investigative backend, data
            handling becomes the responsibility of the deploying agency and must follow
            that agency's evidence-retention policy and the jurisdiction's data
            protection law. The interface is built so that requirement can be met - it
            does not satisfy it on its own.
          </p>
        </div>
      </Dialog>

      <SignOutDialog
        open={signOutOpen}
        onClose={() => setSignOutOpen(false)}
        onSignedOut={() => {
          setSignOutOpen(false)
          navigate('/', { replace: true })
        }}
      />
    </div>
  )
}

function SectionTitle({ title, detail }: { title: string; detail: string }) {
  return (
    <div>
      <h2 className="text-[1rem] font-medium tracking-[-0.015em] text-parchment">{title}</h2>
      <p className="mt-1 text-[0.8125rem] text-parchment-faint">{detail}</p>
    </div>
  )
}

function Detail({
  term,
  detail,
  mono = false,
}: {
  term: string
  detail: string
  mono?: boolean
}) {
  return (
    <div>
      <dt className="text-[0.625rem] font-medium tracking-[0.14em] text-parchment-faint uppercase">
        {term}
      </dt>
      <dd
        className={cn(
          'mt-1.5 truncate text-[0.875rem] text-parchment-dim',
          mono && 'font-mono tracking-[0.04em] text-brass-500',
        )}
      >
        {detail}
      </dd>
    </div>
  )
}
