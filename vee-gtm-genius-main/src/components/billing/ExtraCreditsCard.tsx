import { useState } from 'react';
import { Coins } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Badge } from '@/components/ui/badge';
import { useBillingActions } from '@/hooks/useBillingActions';
import { formatCurrencyCents } from '@/lib/billing/planCatalogue';
import { TOPUP_PACKS, type BillingSummary, type TopUpPack } from '@/lib/billing/types';

interface ExtraCreditsCardProps {
  summary: BillingSummary;
}

export function ExtraCreditsCard({ summary }: ExtraCreditsCardProps) {
  const overageRateCents = summary.overage_rate_per_1000_cents ?? 0;

  // Projected overage cost from the current period's overage credits.
  // This stays at $0 until runtime credit debit lands; the card still
  // exists so users see the rate they'd pay.
  const projectedCostCents = Math.round(((summary.overage_credits ?? 0) / 1000) * overageRateCents);

  return (
    <Card className="flex h-full flex-col gap-4 p-5">
      <div className="flex items-center gap-2">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#F5F3FF] text-[#594CE8]">
          <Coins className="h-3.5 w-3.5" />
        </span>
        <h3 className="text-sm font-semibold text-[#10141A]">Extra credits</h3>
      </div>

      <div className="space-y-1">
        <div className="text-[11px] uppercase tracking-[0.08em] text-[#676597]">
          Overage rate{summary.plan_name ? ` for ${summary.plan_name}` : ''}
        </div>
        <div className="text-2xl font-extrabold tracking-tight text-[#10141A]">
          ${(overageRateCents / 100).toFixed(0)}
        </div>
        <div className="text-xs text-[#676597]">per 1,000 credits</div>
      </div>

      <div className="text-xs text-[#676597]">
        Current extra usage{' '}
        <span className="font-semibold text-[#10141A]">
          {formatCurrencyCents(projectedCostCents)}
        </span>
      </div>

      <div className="mt-auto space-y-3">
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <div className="flex items-center justify-between gap-3 rounded-[12px] border border-[#E1DBFF] px-3 py-2">
                <div className="leading-tight">
                  <div className="text-xs font-semibold text-[#10141A]">Auto-reload</div>
                  <div className="text-[11px] text-[#676597]">Automatically buy more credits when your balance is low.</div>
                </div>
                <Switch checked={false} disabled aria-label="Auto-reload (coming soon)" />
              </div>
            </TooltipTrigger>
            <TooltipContent side="top">Coming soon</TooltipContent>
          </Tooltip>
        </TooltipProvider>

        <BuyCreditsPopover />
      </div>
    </Card>
  );
}

function BuyCreditsPopover() {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState<TopUpPack | null>(null);
  const { buyTopUp, isReady } = useBillingActions();

  async function handleBuy(pack: TopUpPack) {
    if (!isReady || loading) return;
    setLoading(pack);
    try {
      await buyTopUp(pack);
    } finally {
      setLoading(null);
    }
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="w-full" disabled={!isReady}>
          Buy credits
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[320px] p-3">
        <div className="mb-2 px-1">
          <div className="text-sm font-semibold text-[#10141A]">Buy credit pack</div>
          <div className="text-xs text-[#676597]">One-time payment, applied to your current period.</div>
        </div>
        <div className="space-y-2">
          {(['small', 'medium', 'large'] as const).map((key) => {
            const pack = TOPUP_PACKS[key];
            const isLoading = loading === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => handleBuy(key)}
                disabled={!!loading}
                className="flex w-full items-center justify-between gap-3 rounded-[10px] border border-[#E1DBFF] px-3 py-2 text-left transition-colors hover:border-[#594CE8] hover:bg-[#F5F3FF] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <div className="leading-tight">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-semibold text-[#10141A]">
                      {pack.credits.toLocaleString()} credits
                    </span>
                    {pack.badge ? (
                      <Badge className="border-0 bg-[#E0F4EA] text-[#1F7A4D] text-[10px] font-semibold px-1.5 py-0 h-4">
                        {pack.badge}
                      </Badge>
                    ) : null}
                  </div>
                  <div className="text-[11px] text-[#676597]">
                    ${(pack.perThousandCents / 100).toFixed(0)} per 1,000
                  </div>
                </div>
                <div className="text-sm font-semibold text-[#10141A]">
                  {isLoading ? 'Loading…' : formatCurrencyCents(pack.priceCents)}
                </div>
              </button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}
