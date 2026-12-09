import { format } from 'date-fns';
import { DollarSign } from "@/components/icons/ds";
import {
  Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { ROLE_LENS_OPTIONS } from './demoData';
import type { AnalyseFilters, ValueAuditData } from './types';

interface Props {
  open: boolean;
  onClose: () => void;
  data: ValueAuditData;
  filters: AnalyseFilters;
}

export default function ValueAuditSheet({ open, onClose, data, filters }: Props) {
  const { toast } = useToast();
  const lensLabel = ROLE_LENS_OPTIONS.find((o) => o.value === filters.roleLens)?.label ?? '';
  const timeLabel = `${format(filters.dateRange.from, 'MMM d')} – ${format(filters.dateRange.to, 'MMM d, yyyy')}`;

  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
      <SheetContent className="sm:max-w-md overflow-y-auto">
        <SheetHeader className="pb-4">
          <SheetTitle className="flex items-center gap-2 text-lg">
            <DollarSign className="w-5 h-5 text-[#676597]" />
            Value Audit Trail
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

        {/* Attributed value */}
        <div className="mb-6">
          <p className="text-[10px] font-semibold tracking-[0.12em] uppercase text-muted-foreground mb-1">
            Attributed Value
          </p>
          <p className="text-3xl font-bold text-foreground">{data.totalAttributed}</p>
        </div>

        {/* Breakdown rows */}
        <div className="space-y-4 mb-8">
          {data.breakdowns.map((row) => (
            <div key={row.label} className="rounded-ds-8 border border-border p-4">
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm font-medium text-foreground">{row.label}</p>
                <p className="text-sm font-semibold text-foreground">{row.value}</p>
              </div>
              <div className="w-full h-2 rounded-full bg-[#F5F3FF] overflow-hidden">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${(row.rawValue / row.maxValue) * 100}%`,
                    backgroundColor: row.color,
                  }}
                />
              </div>
              {row.subtitle && (
                <p className="text-xs text-muted-foreground mt-1.5">{row.subtitle}</p>
              )}
            </div>
          ))}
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
