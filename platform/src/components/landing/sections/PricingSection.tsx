import { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Check, ArrowRight } from "@/components/icons/ds";
import { SignInButton, useUser } from '@clerk/clerk-react';
import { PRICING_TIERS, getPrice } from '@/lib/pricingData';
import type { BillingPeriod } from '@/lib/pricingData';
import { useStartCheckout } from '@/hooks/useStartCheckout';
import type { PlanKey } from '@/lib/billing/types';
import { PlanGlyph } from '@/components/billing/PlanGlyph';
import { UltraContactDialog } from '@/components/pricing/UltraContactDialog';

export function PricingSection() {
  const [billingPeriod, setBillingPeriod] = useState<BillingPeriod>('annual');
  const isAnnual = billingPeriod === 'annual';
  const { isSignedIn } = useUser();
  const startCheckout = useStartCheckout();
  const [ultraDialogOpen, setUltraDialogOpen] = useState(false);

  return (
    <section id="pricing" className="py-20 px-4">
      <div className="container mx-auto">
        <div className="text-center mb-8">
          <h2 className="text-4xl font-bold mb-4 text-foreground">
            Pricing Built for Outcomes
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto mb-8">
            Never pay for basic tasks. You only spend credits on the high-value
            AI and generative assets that power your go-to-market engine.
          </p>

          {/* Billing Toggle */}
          <div className="flex items-center justify-center gap-3 mb-8">
            <span
              className={`text-sm font-medium transition-colors ${
                !isAnnual ? 'text-foreground' : 'text-muted-foreground'
              }`}
            >
              Monthly
            </span>
            <Switch
              checked={isAnnual}
              onCheckedChange={(checked) =>
                setBillingPeriod(checked ? 'annual' : 'monthly')
              }
            />
            <span
              className={`text-sm font-medium transition-colors ${
                isAnnual ? 'text-foreground' : 'text-muted-foreground'
              }`}
            >
              Annually
            </span>
            {isAnnual && (
              <Badge className="bg-[#F5F3FF] text-[#52c49d] border-[#E1DBFF] text-xs">
                Save ~20%
              </Badge>
            )}
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-6 max-w-5xl mx-auto">
          {PRICING_TIERS.map((tier) => (
            <Card
              key={tier.id}
              className={`relative h-full flex flex-col ${
                tier.highlighted
                  ? 'border-2 border-primary ring-4 ring-primary/10'
                  : ''
              }`}
            >
              {tier.highlightLabel && (
                <Badge className="absolute -top-3 left-1/2 transform -translate-x-1/2 bg-primary text-primary-foreground border-0">
                  {tier.highlightLabel}
                </Badge>
              )}

              <CardContent className="p-6 text-center flex-1 flex flex-col">
                <div className="flex justify-center mb-3">
                  <PlanGlyph plan={tier.id as PlanKey} size="md" />
                </div>
                <h3 className="text-xl font-bold text-foreground mb-1">
                  {tier.name}
                </h3>
                <p className="text-sm text-muted-foreground mb-4">
                  {tier.tagline}
                </p>

                <div className="flex items-baseline justify-center mb-1">
                  <span className="text-3xl font-bold text-primary">
                    {getPrice(tier, billingPeriod)}
                    {tier.priceSuffix || ''}
                  </span>
                  {tier.priceAnnual !== null && (
                    <span className="text-muted-foreground ml-1 text-sm">
                      /month
                    </span>
                  )}
                </div>
                <p className="text-xs text-muted-foreground mb-6">
                  {tier.creditsPerMonth} credits / month
                </p>

                <div className="space-y-2 mb-6 flex-1">
                  {tier.features.map((feature) => (
                    <div key={feature} className="flex items-start">
                      <Check className="h-4 w-4 text-primary mr-2 flex-shrink-0 mt-0.5" />
                      <span className="text-sm text-left text-muted-foreground">
                        {feature}
                      </span>
                    </div>
                  ))}
                </div>

                {tier.id === 'ultra' ? (
                  <Button
                    className="w-full rounded-full glassmorphic-panel hover:bg-primary/20"
                    onClick={() => setUltraDialogOpen(true)}
                  >
                    {tier.ctaText}
                  </Button>
                ) : isSignedIn ? (
                  <Button
                    className={`w-full rounded-full ${
                      tier.highlighted
                        ? 'glassmorphic-cta'
                        : 'glassmorphic-panel hover:bg-primary/20'
                    }`}
                    onClick={() => startCheckout(tier.id as PlanKey, billingPeriod)}
                  >
                    {tier.ctaText}{' '}
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                ) : (
                  <SignInButton
                    mode="modal"
                    forceRedirectUrl={`/checkout?plan=${tier.id}&cadence=${billingPeriod}`}
                    signUpForceRedirectUrl={`/checkout?plan=${tier.id}&cadence=${billingPeriod}`}
                  >
                    <Button
                      className={`w-full rounded-full ${
                        tier.highlighted
                          ? 'glassmorphic-cta'
                          : 'glassmorphic-panel hover:bg-primary/20'
                      }`}
                    >
                      {tier.ctaText}{' '}
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </Button>
                  </SignInButton>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
      <UltraContactDialog open={ultraDialogOpen} onOpenChange={setUltraDialogOpen} />
    </section>
  );
}
