import { PublicHeader } from '@/components/layout/PublicHeader';
import { PublicFooter } from '@/components/layout/PublicFooter';
import SEO from '@/components/SEO';
import { CreditsHero } from '@/components/pricing/CreditsHero';
import { ConnectiveTissueGrid } from '@/components/pricing/ConnectiveTissueGrid';
import { CognitiveEnginesSection } from '@/components/pricing/CognitiveEnginesSection';
import { PremiumExecutionSection } from '@/components/pricing/PremiumExecutionSection';
import { AgentTeardowns } from '@/components/pricing/AgentTeardowns';
import { Button } from '@/components/ui/button';
import { ArrowRight } from "@/components/icons/ds";
import { Link } from 'react-router-dom';

export default function HowCreditsWork() {
  return (
    <div className="min-h-screen bg-white font-jakarta antialiased">
      <SEO
        title="How Vee Credits Work"
        description="We don't tax your logic. You only pay for outcomes. See exactly how Vee Credits power your GTM agents."
        canonicalPath="/pricing/how-credits-work"
      />
      <PublicHeader />

      <CreditsHero />
      <ConnectiveTissueGrid />
      <CognitiveEnginesSection />
      <PremiumExecutionSection />
      <AgentTeardowns />

      {/* Bottom CTA */}
      <section
        data-header-theme="dark"
        className="py-24 px-4"
        style={{
          background:
            'linear-gradient(135deg, rgb(20, 0, 50) 0%, rgb(15, 0, 40) 50%, rgb(40, 5, 25) 100%)',
        }}
      >
        <div className="container mx-auto text-center max-w-2xl">
          <h2 className="text-3xl sm:text-4xl font-bold text-corp-violet-white mb-4">
            Ready to see what your agents will cost?
          </h2>
          <p className="text-corp-violet-white/70 mb-8 text-lg">
            Start with a 14-day free trial and 2,500 credits. Build, test, and see the value before you commit.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link to="/pricing">
              <Button
                size="lg"
                className="bg-white text-primary hover:bg-white/90 font-semibold px-8 h-12 text-base"
              >
                View Plans <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      <PublicFooter />
    </div>
  );
}
