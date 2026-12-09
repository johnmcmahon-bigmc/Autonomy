import { FilterChip } from '@/components/ui/filter-chip';
import { Input } from '@/components/ui/input';
import { Search } from '@/components/icons/ds';

export type TypeFilter = 'all' | 'product' | 'service';
// Status filter type kept for backwards compatibility with the page state
// (treated as a no-op — defaults to 'all' and never changes).
export type StatusFilter = 'all' | 'active' | 'draft';

interface Props {
  typeFilter: TypeFilter;
  onTypeChange: (next: TypeFilter) => void;
  search: string;
  onSearchChange: (next: string) => void;
}

export function ProductsServicesFilters({
  typeFilter,
  onTypeChange,
  search,
  onSearchChange,
}: Props) {
  return (
    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
      <div className="flex items-center gap-2 flex-wrap">
        <FilterChip selected={typeFilter === 'all'} onClick={() => onTypeChange('all')}>
          All
        </FilterChip>
        <FilterChip selected={typeFilter === 'product'} onClick={() => onTypeChange('product')}>
          Products
        </FilterChip>
        <FilterChip selected={typeFilter === 'service'} onClick={() => onTypeChange('service')}>
          Services
        </FilterChip>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search items…"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          className="pl-9 w-full lg:w-[260px]"
        />
      </div>
    </div>
  );
}
