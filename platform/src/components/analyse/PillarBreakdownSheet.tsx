import { format } from 'date-fns';
import { Lock } from "@/components/icons/ds";
import { CustomBoltIcon } from '@/components/stars/canvas/icons/FlowIcons';
import {
  Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription,
} from '@/components/ui/sheet';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { ROLE_LENS_OPTIONS } from './demoData';
import type { AnalyseFilters, PillarBreakdownData, PillarDeal } from './types';

interface Props {
  open: boolean;
  onClose: () => void;
  data: PillarBreakdownData | null;
  filters: AnalyseFilters;
}

const STATUS_STYLES: Record<PillarDeal['status'], { label: string; className: string }> = {
  SAVED: { label: 'SAVED', className: 'bg-[#52c49d] text-[#F8F8FF]' },
  REVIVED: { label: 'REVIVED', className: 'bg-[#F5F3FF] text-[#594CE8] border-[#E1DBFF]' },
  WON: { label: 'WON', className: 'bg-[#594CE8] text-[#F8F8FF]' },
  AT_RISK: { label: 'AT RISK', className: 'bg-[#F5F3FF] text-[#c9201d] border-[#E1DBFF]' },
};

export default function PillarBreakdownSheet({ open, onClose, data, filters }: Props) {
  const { toast } = useToast();
  const lensLabel = ROLE_LENS_OPTIONS.find((o) => o.value === filters.roleLens)?.label ?? '';
  const timeLabel = `${format(filters.dateRange.from, 'MMM d')} – ${format(filters.dateRange.to, 'MMM d, yyyy')}`;

  if (!data) return null;

  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
      <SheetContent className="sm:max-w-md overflow-y-auto">
        <SheetHeader className="pb-4">
          <SheetTitle className="flex items-center gap-2 text-lg">
            <CustomBoltIcon className="w-5 h-5" color="#676597" />
            Pillar Breakdown
          </SheetTitle>
          <SheetDescription className="text-xs text-muted-foreground">
            Filters: {lensLabel.replace(' Lens', '')} &bull; {timeLabel}
          </SheetDescription>
        </SheetHeader>

        {/* Info banner */}
        <div className="rounded-ds-8 border border-[#E1DBFF] bg-[#F5F3FF] p-3 mb-6">
          <p className="text-sm text-[#594CE8] leading-relaxed">
            This data view has been specifically generated for the{' '}
            <strong>{lensLabel.replace(' Lens', '')}</strong> lens over the{' '}
            <strong>{timeLabel}</strong>. Math is audit-ready.
          </p>
        </div>

        {/* Section title */}
        <div className="flex items-center gap-2 mb-4">
          <Lock className="w-4 h-4 text-muted-foreground" />
          <h3 className="text-sm font-semibold text-foreground">{data.sectionTitle}</h3>
        </div>

        {/* Deal cards */}
        <div className="space-y-3 mb-8">
          {data.deals.map((deal) => {
            const style = STATUS_STYLES[deal.status];
            return (
              <div
                key={deal.id}
                className="flex items-center justify-between rounded-ds-8 border border-border p-4 bg-[#F8F8FF]/50"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground">{deal.companyName}</p>
                  <p className="text-xs text-muted-foreground">via {deal.agentName}</p>
                </div>
                <div className="text-right shrink-0 ml-3">
                  <p className="text-sm font-semibold text-foreground">{deal.amount}</p>
                  <Badge variant="outline" className={`text-[10px] mt-0.5 ${style.className}`}>
                    {style.label}
                  </Badge>
                </div>
              </div>
            );
          })}
        </div>

        {/* Export */}
        <Button
          variant="outline"
          className="w-full"
          onClick={() => toast({ title: 'CSV export coming soon', description: 'This feature is under development.' })}
        >
          Export Audit to CSV
        </Button>
      </SheetContent>
    </Sheet>
  );
}
