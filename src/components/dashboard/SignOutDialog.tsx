import { LogOut } from 'lucide-react'
import { Dialog } from '@/components/ui/Dialog'
import { Button } from '@/components/ui/Button'
import { useAuth } from '@/session/authStore'
import { useCaseSession } from '@/session/caseStore'

/* ============================================================================
   SignOutDialog

   Signing out is never immediate. It discards the whole session - the shift's
   reconstructions included - so the officer is told exactly what they are
   about to lose before it happens.
   ========================================================================= */

export interface SignOutDialogProps {
  open: boolean
  onClose: () => void
  onSignedOut: () => void
}

export function SignOutDialog({ open, onClose, onSignedOut }: SignOutDialogProps) {
  const { officer, signOut } = useAuth()
  const { reconstructions } = useCaseSession()

  const count = reconstructions.length

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="End this session?"
      description={
        officer
          ? `You are signed in as ${officer.rank} ${officer.name} · ${officer.badgeId}.`
          : undefined
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Stay signed in
          </Button>
          <Button
            variant="danger"
            icon={LogOut}
            onClick={() => {
              signOut()
              onSignedOut()
            }}
          >
            Sign out
          </Button>
        </>
      }
    >
      <p>
        Signing out closes the portal session and returns you to the public overview.
      </p>

      <p className="mt-4">
        {count === 0
          ? 'There is nothing held in this session.'
          : `${count} reconstruction${count === 1 ? '' : 's'} and the duty log for this shift are held in this session only. They will be discarded and cannot be recovered.`}
      </p>
    </Dialog>
  )
}
