import { Search, X } from "@/components/icons/ds";
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

export interface DiscoverFilters {
  search: string;
  category: string;
  direction: string;
  beneficiary: string;
  builder: string;
}

const CATEGORIES = [
  'Market Intelligence & Base Enrichment',
  'Sales Orchestration & Pipeline Velocity',
  'Product Discovery, Feedback & Strategy',
  'Engineering Alignment & Execution',
  'Asset Generation & Media Synthesis',
  'Technical Customer Success & Revenue Protection',
  'Agentic Commerce & Financial Operations',
  'Workspace Orchestration & Internal Knowledge',
];

const DIRECTIONS = [
  'CRM -> Internal',
  'External -> CRM',
  'CRM -> CRM',
  'Sales -> Product',
  'Product -> Engineering',
  'Engineering -> Customer Success',
  'Finance -> CRM',
  'Finance -> Customer Success',
  'Cross-Functional -> Executive',
];

interface DiscoverFilterBarProps {
  filters: DiscoverFilters;
  onChange: (filters: DiscoverFilters) => void;
}

function FilterPill({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`shrink-0 text-xs font-medium rounded-full px-3 py-1.5 border transition-colors ${
        active
          ? 'bg-primary text-primary-foreground border-primary'
          : 'bg-card text-muted-foreground border-border hover:border-primary/50 hover:text-foreground'
      }`}
    >
      {label}
    </button>
  );
}

export function DiscoverFilterBar({ filters, onChange }: DiscoverFilterBarProps) {
  const set = (partial: Partial<DiscoverFilters>) =>
    onChange({ ...filters, ...partial });

  const hasActiveFilters =
    filters.category || filters.direction || filters.beneficiary || filters.builder !== 'Vee' || filters.search;

  return (
    <div className="space-y-3">
      {/* Search input */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
        <Input
          placeholder="Search agents…"
          value={filters.search}
          onChange={(e) => set({ search: e.target.value })}
          className="pl-9 h-9 text-sm"
        />
        {filters.search && (
          <button
            onClick={() => set({ search: '' })}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Category pills */}
      <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
        <FilterPill
          label="All Categories"
          active={!filters.category}
          onClick={() => set({ category: '' })}
        />
        {CATEGORIES.map((cat) => {
          // Use abbreviated label for pill
          const short = cat.split(' ').slice(0, 2).join(' ');
          return (
            <FilterPill
              key={cat}
              label={short}
              active={filters.category === cat}
              onClick={() => set({ category: filters.category === cat ? '' : cat })}
            />
          );
        })}
      </div>

      {/* Direction + Builder row */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-xs text-muted-foreground shrink-0">Direction:</span>
        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none flex-1">
          <FilterPill
            label="All"
            active={!filters.direction}
            onClick={() => set({ direction: '' })}
          />
          {DIRECTIONS.map((dir) => (
            <FilterPill
              key={dir}
              label={dir}
              active={filters.direction === dir}
              onClick={() => set({ direction: filters.direction === dir ? '' : dir })}
            />
          ))}
        </div>

        <div className="h-4 w-px bg-border shrink-0 hidden sm:block" />

        <span className="text-xs text-muted-foreground shrink-0">Builder:</span>
        <FilterPill
          label="Vee"
          active={filters.builder === 'Vee'}
          onClick={() => set({ builder: filters.builder === 'Vee' ? '' : 'Vee' })}
        />
        <FilterPill
          label="Community"
          active={filters.builder === 'Community'}
          onClick={() => set({ builder: filters.builder === 'Community' ? '' : 'Community' })}
        />

        {hasActiveFilters && (
          <Button
            variant="ghost"
            size="sm"
            className="text-xs text-muted-foreground gap-1 h-7 ml-auto shrink-0"
            onClick={() =>
              onChange({ search: '', category: '', direction: '', beneficiary: '', builder: 'Vee' })
            }
          >
            <X className="h-3 w-3" />
            Clear
          </Button>
        )}
      </div>
    </div>
  );
}
