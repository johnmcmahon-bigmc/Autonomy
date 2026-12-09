import { Check, Minus } from "@/components/icons/ds";
import { HelpCircleViolet } from "@/components/icons/HelpCircleViolet";
import {
  Table,
  TableHeader,
  TableHead,
  TableBody,
  TableRow,
  TableCell,
} from '@/components/ui/table';
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from '@/components/ui/accordion';
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from '@/components/ui/tooltip';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { COMPARISON_CATEGORIES, PRICING_TIERS, getPrice } from '@/lib/pricingData';
import type { BillingPeriod, ComparisonFeature } from '@/lib/pricingData';

interface PricingComparisonTableProps {
  billingPeriod: BillingPeriod;
}

function CellValue({ value }: { value: string | boolean }) {
  if (value === true)
    return <Check className="h-5 w-5 text-[#52c49d] mx-auto" />;
  if (value === false)
    return <Minus className="h-4 w-4 text-muted-foreground/40 mx-auto" />;
  return (
    <span className="text-sm text-foreground text-center block">{value}</span>
  );
}

function FeatureName({ feature }: { feature: ComparisonFeature }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className="text-sm text-foreground">{feature.name}</span>
      {feature.tooltip && (
        <Tooltip>
          <TooltipTrigger asChild>
            <HelpCircleViolet className="h-3.5 w-3.5 shrink-0 cursor-help" />
          </TooltipTrigger>
          <TooltipContent
            side="top"
            className="max-w-xs text-xs leading-relaxed"
          >
            {feature.tooltip}
          </TooltipContent>
        </Tooltip>
      )}
    </span>
  );
}

export function PricingComparisonTable({
  billingPeriod,
}: PricingComparisonTableProps) {
  return (
    <section data-header-theme="light" className="py-16 px-4 bg-white">
      <div className="container mx-auto max-w-5xl">
        <h2
          id="compare-plans"
          className="text-3xl font-bold text-foreground text-center mb-2 scroll-mt-24"
        >
          Compare Plans
        </h2>
        <p className="text-muted-foreground text-center mb-12 max-w-xl mx-auto">
          Every plan includes unlimited seats, unmetered connective tissue, and
          full access to the agent builder.
        </p>

        {/* ── Desktop Table (lg+) ───────────────────────────────────────── */}
        <div className="hidden lg:block">
          {/* Sticky tier header */}
          <div
            className="sticky z-40 bg-white/95 backdrop-blur-sm border-b border-border"
            style={{ top: 64 }}
          >
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-[40%]" />
                  {PRICING_TIERS.map((tier) => (
                    <TableHead
                      key={tier.id}
                      className={`text-center w-[20%] ${
                        tier.highlighted ? 'bg-corp-accent/5' : ''
                      }`}
                    >
                      <div className="py-2">
                        <p className="font-semibold text-foreground text-base">
                          {tier.name}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {getPrice(tier, billingPeriod)}
                          {tier.priceSuffix || ''}
                          {tier.priceAnnual !== null ? '/mo' : ''}
                        </p>
                      </div>
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
            </Table>
          </div>

          {/* Category accordions */}
          <Accordion
            type="multiple"
            defaultValue={COMPARISON_CATEGORIES.map((c) => c.name)}
          >
            {COMPARISON_CATEGORIES.map((category) => (
              <AccordionItem key={category.name} value={category.name}>
                <AccordionTrigger className="text-base font-semibold text-foreground px-4 hover:no-underline">
                  {category.name}
                </AccordionTrigger>
                <AccordionContent>
                  <Table>
                    <TableBody>
                      {category.features.map((feature) => (
                        <TableRow
                          key={feature.name}
                          className="hover:bg-muted/30"
                        >
                          <TableCell className="w-[40%] py-3">
                            <FeatureName feature={feature} />
                          </TableCell>
                          <TableCell className="w-[20%] text-center py-3">
                            <CellValue value={feature.pro} />
                          </TableCell>
                          <TableCell
                            className={`w-[20%] text-center py-3 ${
                              PRICING_TIERS[1].highlighted
                                ? 'bg-corp-accent/[0.02]'
                                : ''
                            }`}
                          >
                            <CellValue value={feature.max} />
                          </TableCell>
                          <TableCell className="w-[20%] text-center py-3">
                            <CellValue value={feature.ultra} />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>

        {/* ── Mobile Plan Tabs (<lg) ────────────────────────────────────── */}
        <div className="lg:hidden">
          <Tabs defaultValue="max">
            <TabsList className="w-full mb-6">
              {PRICING_TIERS.map((tier) => (
                <TabsTrigger
                  key={tier.id}
                  value={tier.id}
                  className="flex-1 text-sm"
                >
                  {tier.name}
                </TabsTrigger>
              ))}
            </TabsList>

            {PRICING_TIERS.map((tier) => (
              <TabsContent key={tier.id} value={tier.id}>
                <div className="text-center mb-6">
                  <p className="text-2xl font-bold text-foreground">
                    {getPrice(tier, billingPeriod)}
                    {tier.priceSuffix || ''}
                    {tier.priceAnnual !== null && (
                      <span className="text-base font-normal text-muted-foreground">
                        /mo
                      </span>
                    )}
                  </p>
                  <p className="text-sm text-muted-foreground mt-1">
                    {tier.creditsPerMonth} credits / month
                  </p>
                </div>

                <Accordion
                  type="multiple"
                  defaultValue={COMPARISON_CATEGORIES.map((c) => c.name)}
                >
                  {COMPARISON_CATEGORIES.map((category) => (
                    <AccordionItem key={category.name} value={category.name}>
                      <AccordionTrigger className="text-sm font-semibold text-foreground hover:no-underline">
                        {category.name}
                      </AccordionTrigger>
                      <AccordionContent>
                        <div className="space-y-3">
                          {category.features.map((feature) => {
                            const value =
                              feature[
                                tier.id as keyof Pick<
                                  typeof feature,
                                  'pro' | 'max' | 'ultra'
                                >
                              ];
                            return (
                              <div
                                key={feature.name}
                                className="flex items-center justify-between py-1.5"
                              >
                                <FeatureName feature={feature} />
                                <div className="shrink-0 ml-4">
                                  {value === true ? (
                                    <Check className="h-5 w-5 text-[#52c49d]" />
                                  ) : value === false ? (
                                    <Minus className="h-4 w-4 text-muted-foreground/40" />
                                  ) : (
                                    <span className="text-sm text-foreground font-medium">
                                      {value}
                                    </span>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              </TabsContent>
            ))}
          </Tabs>
        </div>
      </div>
    </section>
  );
}
