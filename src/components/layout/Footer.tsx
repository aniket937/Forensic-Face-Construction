import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { cn } from '@/lib/cn'
import { Container } from '@/components/ui/Section'
import { Dialog } from '@/components/ui/Dialog'
import { Button } from '@/components/ui/Button'
import { StatusPill } from '@/components/ui/StatusPill'
import { Wordmark } from '@/components/brand/Emblem'
import { APP_BUILD, APP_NAME, APP_VERSION, NAV_LINKS } from '@/content/landing'

/* ============================================================================
   Footer

   Deliberately sparse. Policy links open in-page dialogs rather than routing
   to stub pages - there are no dead ends anywhere in this build.
   ========================================================================= */

type PolicyKey = 'handling' | 'terms'

interface Policy {
  title: string
  description: string
  paragraphs: string[]
}

/* The copy below describes what this build actually does. It is a factual
   statement about a frontend preview, not a substitute for the policies a
   deploying agency would publish. */
const POLICIES: Record<PolicyKey, Policy> = {
  handling: {
    title: 'Data Handling',
    description: 'What this preview build does - and does not - do with information.',
    paragraphs: [
      'This is a frontend preview. It runs entirely in your browser. There is no server, no database and no analytics endpoint behind it, and nothing you enter is transmitted anywhere.',
      'Signing in stores your session identity and interface preferences in the tab’s session storage, so a refresh does not sign you out. Both are cleared when the tab closes. Reconstructions and the duty log are held in page memory only and are never written to storage.',
      'When this interface is connected to a live investigative backend, data handling becomes the responsibility of the deploying agency and must follow that agency’s evidence-retention policy and the jurisdiction’s data protection law. The interface is built so that requirement can be met - it does not satisfy it on its own.',
    ],
  },
  terms: {
    title: 'Terms of Use',
    description: 'The intended scope and limits of this system.',
    paragraphs: [
      'This system is designed for use by authorised law enforcement personnel within an active investigation. Access is expected to be controlled by the deploying agency.',
      'A reconstruction produced here is an investigative aid. It represents a witness account, not a positive identification, and should never be treated as evidence of identity on its own.',
      'Every reconstruction carries the record of who described it and what was changed. That provenance is part of the output and is not intended to be separated from it.',
      'This preview build is unreleased software provided for demonstration and evaluation. It is not certified for operational casework.',
    ],
  },
}

export function Footer() {
  const [policy, setPolicy] = useState<PolicyKey | null>(null)
  const year = new Date().getFullYear()

  return (
    <footer className="relative border-t border-brass-300/8">
      <Container width="wide" className="py-14 sm:py-16">
        <div className="flex flex-col gap-12 lg:flex-row lg:items-start lg:justify-between">
          {/* Identity */}
          <div className="max-w-sm">
            <Wordmark />

            <p className="mt-5 text-sm leading-relaxed text-parchment-faint">
              {APP_NAME}. Built to turn a witness account into something an
              investigation can act on.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-2">
              <StatusPill tone="neutral">v{APP_VERSION}</StatusPill>
              <StatusPill tone="brass">{APP_BUILD}</StatusPill>
            </div>
          </div>

          {/* Link columns */}
          <div className="grid grid-cols-2 gap-x-10 gap-y-10 sm:grid-cols-3 lg:gap-x-16">
            <FooterColumn title="Platform">
              {NAV_LINKS.map((link) => (
                <FooterLink key={link.href} href={link.href}>
                  {link.label}
                </FooterLink>
              ))}
            </FooterColumn>

            <FooterColumn title="Access">
              <FooterLink to="/login">Sign in</FooterLink>
              <FooterLink href="#platform">How it works</FooterLink>
              <FooterLink href="#method">Method</FooterLink>
            </FooterColumn>

            <FooterColumn title="Policy">
              <FooterButton onClick={() => setPolicy('handling')}>
                Data Handling
              </FooterButton>
              <FooterButton onClick={() => setPolicy('terms')}>Terms of Use</FooterButton>
            </FooterColumn>
          </div>
        </div>

        <div className="hairline my-10" />

        <div className="flex flex-col gap-4 text-[0.75rem] text-parchment-faint sm:flex-row sm:items-center sm:justify-between">
          <p>© {year} {APP_NAME}. All rights reserved.</p>

          <p className="flex items-center gap-2">
            <span className="text-parchment-mute">Developed by</span>
            {/* Replace with the project team's credit line. */}
            <span className="font-medium text-parchment-dim">
              Final Year Engineering Project
            </span>
          </p>
        </div>
      </Container>

      {policy && (
        <Dialog
          open
          onClose={() => setPolicy(null)}
          title={POLICIES[policy].title}
          description={POLICIES[policy].description}
          size="lg"
          footer={
            <Button variant="secondary" onClick={() => setPolicy(null)}>
              Close
            </Button>
          }
        >
          <div className="flex flex-col gap-4">
            {POLICIES[policy].paragraphs.map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}
          </div>
        </Dialog>
      )}
    </footer>
  )
}

/* -------------------------------------------------------------------------
   Footer sub-parts
   ---------------------------------------------------------------------- */

function FooterColumn({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="text-eyebrow font-medium uppercase text-parchment-faint">{title}</h2>
      <ul className="mt-5 flex flex-col gap-3">{children}</ul>
    </div>
  )
}

const LINK_CLASSES = cn(
  'group/link inline-flex items-center gap-1 text-[0.8125rem] text-parchment-mute',
  'transition-colors duration-[var(--duration-normal)] hover:text-parchment',
  'focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-brass-500',
  'rounded-sm',
)

function FooterLink({
  href,
  to,
  children,
}: {
  href?: string
  to?: string
  children: React.ReactNode
}) {
  return (
    <li>
      {to ? (
        <Link to={to} className={LINK_CLASSES}>
          {children}
          <Arrow />
        </Link>
      ) : (
        <a href={href} className={LINK_CLASSES}>
          {children}
          <Arrow />
        </a>
      )}
    </li>
  )
}

function FooterButton({
  onClick,
  children,
}: {
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <li>
      <button type="button" onClick={onClick} className={LINK_CLASSES}>
        {children}
        <Arrow />
      </button>
    </li>
  )
}

function Arrow() {
  return (
    <ArrowUpRight
      size={13}
      strokeWidth={1.9}
      aria-hidden
      className={cn(
        'opacity-0 transition-all duration-[var(--duration-normal)] ease-standard',
        '-translate-x-1 group-hover/link:translate-x-0 group-hover/link:opacity-70',
      )}
    />
  )
}
