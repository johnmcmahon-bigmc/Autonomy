import { useState } from 'react';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { PublicFooter } from '@/components/layout/PublicFooter';
import SEO from '@/components/SEO';
import { PricingHero } from '@/components/pricing/PricingHero';
import { PricingCards } from '@/components/pricing/PricingCards';
import { PricingComparisonTable } from '@/components/pricing/PricingComparisonTable';
import { Button } from '@/components/ui/button';
import { SignInButton, useUser } from '@clerk/clerk-react';
import { ArrowRight } from "@/components/icons/ds";
import { Link } from 'react-router-dom';
import type { BillingPeriod } from '@/lib/pricingData';
import { useStartCheckout } from '@/hooks/useStartCheckout';

export default function Pricing() {
  const [billingPeriod, setBillingPeriod] = useState<BillingPeriod>('annual');
  const { isSignedIn } = useUser();
  const startCheckout = useStartCheckout();

  return (
    <div className="min-h-screen bg-white font-jakarta antialiased">
      <SEO
        title="Pricing"
        description="Credit-based pricing built for outcomes. Never pay for basic tasks — only spend credits on high-value AI and generative assets that power your GTM engine."
        canonicalPath="/pricing"
      />
      <PublicHeader />

      <PricingHero billingPeriod={billingPeriod} onPeriodChange={setBillingPeriod} />
      <PricingCards billingPeriod={billingPeriod} />

      {/* How Credits Work link */}
      <section data-header-theme="light" className="py-8 px-4 bg-white text-center">
        <Link
          to="/pricing/how-credits-work"
          className="inline-flex items-center gap-2 text-primary hover:text-primary/80 font-semibold text-lg transition-colors"
        >
          See how Vee Credits work <ArrowRight className="h-4 w-4" />
        </Link>
      </section>

      <PricingComparisonTable billingPeriod={billingPeriod} />

      {/* Final CTA */}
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
            Start building your GTM engine today.
          </h2>
          <p className="text-corp-violet-white/70 mb-8 text-lg">
            14-day free trial with 2,500 credits. No charge until you're ready.
          </p>
          {isSignedIn ? (
            <Button
              size="lg"
              className="text-white font-semibold px-8 h-12 text-base"
              onClick={() => startCheckout('pro', billingPeriod)}
            >
              Start Free Trial <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          ) : (
            <SignInButton
              mode="modal"
              forceRedirectUrl={`/checkout?plan=pro&cadence=${billingPeriod}`}
              signUpForceRedirectUrl={`/checkout?plan=pro&cadence=${billingPeriod}`}
            >
              <Button
                size="lg"
                className="text-white font-semibold px-8 h-12 text-base"
              >
                Start Free Trial <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </SignInButton>
          )}
        </div>
      </section>

      <PublicFooter />
    </div>
  );
}
