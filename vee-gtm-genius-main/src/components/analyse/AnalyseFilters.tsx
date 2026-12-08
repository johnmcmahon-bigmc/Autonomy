import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ROLE_LENS_OPTIONS } from './demoData';
import DateRangePicker from './DateRangePicker';
import type { AnalyseFilters as Filters } from './types';

interface Props {
  filters: Filters;
  onChange: (f: Filters) => void;
}

export default function AnalyseFilters({ filters, onChange }: Props) {
  return (
    <div className="flex items-center gap-3">
      <DateRangePicker
        value={filters.dateRange}
        onChange={(dateRange) => onChange({ ...filters, dateRange })}
      />

      <Select
        value={filters.roleLens}
        onValueChange={(v) => onChange({ ...filters, roleLens: v as Filters['roleLens'] })}
      >
        <SelectTrigger className="w-[300px] h-10 bg-white hover:bg-[#F8F8FF] transition-colors">
          <span className="!flex items-center gap-2.5 min-w-0">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#F5F3FF]">
              <span className="grid grid-cols-2 gap-[1px]">
                <span className="h-1 w-1 rounded-full bg-[#594CE8]" />
                <span className="h-1 w-1 rounded-full bg-[#594CE8]" />
                <span className="h-1 w-1 rounded-full bg-[#594CE8]" />
                <span className="h-1 w-1 rounded-full bg-[#594CE8]" />
              </span>
            </span>
            <SelectValue />
          </span>
        </SelectTrigger>
        <SelectContent>
          {ROLE_LENS_OPTIONS.map((o) => (
            <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
