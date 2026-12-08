import { useState } from 'react';
import { cn } from '@/lib/utils';
import { Package, Briefcase, Plus } from '@/components/icons/ds';
import { Loader2, Check } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { useProducts, type ProductSummary } from '@/hooks/useProducts';
import { useCurrentProduct } from '@/hooks/useCurrentProduct';
import { AddProductServiceSheet } from '@/components/products/AddProductServiceSheet';

export function GTMHQProductSwitcher() {
  const { products, teams, loading, reload } = useProducts();
  const { product: current, setCurrentProduct } = useCurrentProduct();
  const [sheetOpen, setSheetOpen] = useState(false);

  const visible = products.filter((p) => p.gtm_hq_enabled);

  function handleSelect(p: ProductSummary) {
    if (current?.id === p.id) return;
    setCurrentProduct({
      id: p.id,
      name: p.name,
      description: p.description,
      portfolio: {
        id: current?.portfolio.id ?? '',
        name: current?.portfolio.name ?? '',
        team: {
          id: p.team_id ?? current?.portfolio.team.id ?? '',
          name: current?.portfolio.team.name ?? '',
          organization: {
            id: current?.portfolio.team.organization.id ?? '',
            name: current?.portfolio.team.organization.name ?? '',
          },
        },
      },
    } as any);
  }

  const defaultTeamId = teams[0]?.id ?? current?.portfolio.team.id ?? null;

  return (
    <>
      <div className="flex gap-3 overflow-x-auto pb-1 -mx-1 px-1">
        {loading && visible.length === 0 ? (
          <div className="flex items-center gap-2 text-muted-foreground py-3">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span className="text-[13px]">Loading products…</span>
          </div>
        ) : (
          <>
            {visible.map((p) => {
              const active = current?.id === p.id;
              const Icon = p.type === 'service' ? Briefcase : Package;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleSelect(p)}
                  className={cn(
                    'group relative flex shrink-0 items-center gap-3 rounded-ds-16 border px-4 py-3 text-left transition-all min-w-[200px]',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2',
                    active
                      ? 'border-primary bg-corp-violet-light/40 shadow-card'
                      : 'border-border bg-[#F8F8FF] hover:border-corp-accent/40',
                  )}
                  aria-pressed={active}
                >
                  <span
                    className={cn(
                      'flex h-9 w-9 items-center justify-center rounded-ds-8 shrink-0',
                      active ? 'bg-primary/10 text-primary' : 'bg-corp-violet-light text-corp-accent',
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[14px] font-semibold text-foreground truncate">{p.name}</div>
                    <Badge
                      variant="secondary"
                      className="mt-1 px-2 py-0 text-[10px] capitalize"
                    >
                      {p.type}
                    </Badge>
                  </div>
                  {active && (
                    <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                      <Check className="h-3 w-3" />
                    </span>
                  )}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setSheetOpen(true)}
              className="group flex shrink-0 items-center gap-2 rounded-ds-16 border border-dashed border-border bg-transparent px-4 py-3 text-corp-violet-dark3 transition-colors hover:border-corp-accent hover:text-corp-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 min-w-[120px]"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-ds-8 bg-corp-violet-light text-corp-accent">
                <Plus className="h-4 w-4" />
              </span>
              <span className="text-[14px] font-medium">Add</span>
            </button>
          </>
        )}
      </div>

      <AddProductServiceSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        defaultTeamId={defaultTeamId}
        onSuccess={() => reload()}
      />
    </>
  );
}
