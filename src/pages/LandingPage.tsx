import { PageTransition } from '@/components/layout/PageTransition'
import { Navbar } from '@/components/layout/Navbar'
import { Footer } from '@/components/layout/Footer'
import { SkipLink } from '@/components/layout/SkipLink'
import { HeroSection } from '@/components/landing/HeroSection'
import { WorkflowSection } from '@/components/landing/WorkflowSection'
import { FeaturesSection } from '@/components/landing/FeaturesSection'
import { ComparisonSection } from '@/components/landing/ComparisonSection'
import { VisionSection } from '@/components/landing/VisionSection'
import { FinalCtaSection } from '@/components/landing/FinalCtaSection'
import { AmbientBackground } from '@/components/visual/AmbientBackground'

/* ============================================================================
   LandingPage

   Composition only. Every section owns its own content, layout and motion, so
   this file stays readable as the page grows and reordering a section is a
   one-line change.
   ========================================================================= */

export default function LandingPage() {
  return (
    <PageTransition>
      <SkipLink />

      {/* One viewport-fixed backdrop for the whole page. Its light washes and
          grid mask are sized in viewport units, so it has to be anchored to
          the viewport - anchoring it to a section-height box would push the
          washes off screen and mis-centre the mask. */}
      <AmbientBackground grid particles constellation scan fixed />

      <Navbar />

      <main id="main" className="relative flex-1">
        <HeroSection />

        <WorkflowSection />
        <SectionDivider />
        <FeaturesSection />
        <SectionDivider />
        <ComparisonSection />
        <SectionDivider />
        <VisionSection />
        <FinalCtaSection />
      </main>

      <Footer />
    </PageTransition>
  )
}

/** A fading hairline between sections. Softer than a full-width border. */
function SectionDivider() {
  return (
    <div className="relative mx-auto w-full max-w-[86rem] px-gutter">
      <div className="hairline" />
    </div>
  )
}
