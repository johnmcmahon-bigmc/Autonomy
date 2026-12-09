import { motion } from 'framer-motion';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Check, ArrowRight } from "@/components/icons/ds";
import { SignInButton, useUser } from '@clerk/clerk-react';
import { PRICING_TIERS, getPrice } from '@/lib/pricingData';
import type { BillingPeriod, PricingTier } from '@/lib/pricingData';
import { PlanGlyph } from '@/components/billing/PlanGlyph';
import type { PlanKey } from '@/lib/billing/types';
import { useStartCheckout } from '@/hooks/useStartCheckout';

interface PricingCardsProps {
  billingPeriod: BillingPeriod;
}

export function PricingCards({ billingPeriod }: PricingCardsProps) {
  const { isSignedIn } = useUser();
  const startCheckout = useStartCheckout();

  return (
    <section data-header-theme="light" className="py-16 px-4 bg-white">
      <div className="container mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 max-w-5xl mx-auto">
          {PRICING_TIERS.map((tier, index) => (
            <motion.div
              key={tier.id}
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.5,
                delay: index * 0.1,
                ease: [0.22, 1, 0.36, 1],
              }}
            >
              <Card
                className={`relative h-full flex flex-col overflow-hidden border-0 rounded-[16px] shadow-[var(--card-shadow)] hover:shadow-[var(--card-shadow-card)] transition-shadow ${
                  tier.highlighted ? 'ring-1 ring-corp-accent' : ''
                }`}
              >
                {/* Corner ribbon highlight label */}
                {tier.highlightLabel && (
                  <div
                    className={`absolute top-0 right-0 z-10 text-[#F8F8FF] text-[9px] font-[800] uppercase tracking-widest px-3 py-1 rounded-bl-[8px] ${
                      tier.id === 'max' ? 'bg-corp-accent' : 'bg-[#10141A]'
                    }`}
                  >
                    {tier.highlightLabel}
                  </div>
                )}

                <CardContent className="p-6 sm:p-8 flex flex-col flex-1">
                  {/* Plan icon */}
                  <div className="flex justify-center mb-4">
                    <PlanGlyph plan={tier.id as PlanKey} size="md" />
                  </div>
                  {/* Tier name */}
                  <h3 className="text-lg font-semibold text-foreground mb-1 text-center">
                    {tier.name}
                  </h3>
                  <p className="text-sm text-muted-foreground mb-6 text-center">
                    {tier.tagline}
                  </p>

                  {/* Price */}
                  <div className="mb-2">
                    <span className="text-4xl font-bold text-foreground">
                      {getPrice(tier, billingPeriod)}
                    </span>
                    {tier.priceSuffix && (
                      <span className="text-4xl font-bold text-foreground">
                        {tier.priceSuffix}
                      </span>
                    )}
                    {tier.priceAnnual !== null && (
                      <span className="text-muted-foreground ml-1 text-sm">
                        / month
                      </span>
                    )}
                  </div>

                  {/* Billing detail */}
                  {tier.priceAnnual !== null && (
                    <p className="text-xs text-muted-foreground mb-6">
                      Billed {billingPeriod === 'annual' ? 'annually' : 'monthly'}
                    </p>
                  )}

                  {/* Credits */}
                  <div className="mb-6 p-3 rounded-ds-8 bg-muted/50">
                    <p className="text-sm font-medium text-foreground">
                      {tier.creditsPerMonth}{' '}
                      <span className="text-muted-foreground font-normal">
                        credits / month
                      </span>
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Overage: {tier.overageRate}
                    </p>
                  </div>

                  {/* Features */}
                  <ul className="space-y-3 mb-8 flex-1">
                    {tier.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-2">
                        <Check className="h-4 w-4 text-[#52c49d] mt-0.5 shrink-0" />
                        <span className="text-sm text-foreground">{feature}</span>
                      </li>
                    ))}
                  </ul>

                  {/* Trial info */}
                  {tier.trialInfo && (
                    <Badge
                      className="mb-3 text-xs w-fit border-0 bg-[#52c49d] text-[#F8F8FF]"
                    >
                      {tier.trialInfo}
                    </Badge>
                  )}

                  {/* CTA */}
                  <PlanCta
                    tier={tier}
                    billingPeriod={billingPeriod}
                    isSignedIn={!!isSignedIn}
                    onCheckout={() => startCheckout(tier.id, billingPeriod)}
                  />
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

interface PlanCtaProps {
  tier: PricingTier;
  billingPeriod: BillingPeriod;
  isSignedIn: boolean;
  onCheckout: () => void;
}

function PlanCta({ tier, billingPeriod, isSignedIn, onCheckout }: PlanCtaProps) {
  const buttonClass =
    `w-full h-12 font-semibold rounded-full ${
      tier.id === 'ultra'
        ? 'bg-[#10141A] hover:bg-[#323052] text-[#F8F8FF]'
        : tier.highlighted
          ? 'bg-[#10141A] hover:bg-[#323052] text-[#F8F8FF]'
          : 'bg-corp-accent hover:bg-corp-accent/90 text-[#F8F8FF]'
    }`;

  // Signed-in users skip Clerk and go straight to Stripe checkout. Signed-out
  // users go through Clerk's modal and bounce off /checkout (the trampoline)
  // which fires the same checkout call once bootstrap settles.
  if (isSignedIn) {
    return (
      <Button size="lg" className={buttonClass} onClick={onCheckout}>
        {tier.ctaText} <ArrowRight className="ml-2 h-4 w-4" />
      </Button>
    );
  }

  const redirectUrl = `/checkout?plan=${tier.id}&cadence=${billingPeriod}`;
  return (
    <SignInButton mode="modal" forceRedirectUrl={redirectUrl} signUpForceRedirectUrl={redirectUrl}>
      <Button size="lg" className={buttonClass}>
        {tier.ctaText} <ArrowRight className="ml-2 h-4 w-4" />
      </Button>
    </SignInButton>
  );
}
