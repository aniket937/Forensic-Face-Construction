import { ArrowLeft, FileSearch } from 'lucide-react'
import { PageTransition } from '@/components/layout/PageTransition'
import { Navbar } from '@/components/layout/Navbar'
import { Footer } from '@/components/layout/Footer'
import { SkipLink } from '@/components/layout/SkipLink'
import { Button } from '@/components/ui/Button'
import { Container } from '@/components/ui/Section'
import { EmptyState } from '@/components/ui/EmptyState'
import { AmbientBackground } from '@/components/visual/AmbientBackground'

/* ============================================================================
   NotFoundPage

   A dead end still gets the full chrome and a real way forward - the same
   empty-state treatment used everywhere else in the product.
   ========================================================================= */

export default function NotFoundPage() {
  return (
    <PageTransition>
      <SkipLink />
      <Navbar />
      <AmbientBackground grid particles intensity={0.7} fixed />

      <main id="main" className="relative flex flex-1 items-center pt-24">
        <Container width="narrow">
          <EmptyState
            icon={FileSearch}
            title="No record at this address"
            description="The page you followed does not exist in this build. It may have been renamed, or the link may have been typed by hand."
            action={
              <Button to="/" size="md" icon={ArrowLeft}>
                Back to overview
              </Button>
            }
            secondaryAction={
              <Button to="/login" variant="ghost" size="sm">
                Go to the investigation portal
              </Button>
            }
          />
        </Container>
      </main>

      <Footer />
    </PageTransition>
  )
}
