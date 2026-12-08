import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { SettingsPageHeader } from '@/components/ui/settings-page-header';
import { useToast } from '@/hooks/use-toast';
import { Plus, Package } from '@/components/icons/ds';
import { Loader2 } from 'lucide-react';
import { useProducts, type ProductSummary } from '@/hooks/useProducts';
import { useProductsWithMetrics } from '@/hooks/useProductsWithMetrics';
import { useProductMutations } from '@/hooks/useProductMutations';
import { useCurrentProduct } from '@/hooks/useCurrentProduct';
import { ProductsServicesMetrics } from '@/components/products/ProductsServicesMetrics';
import {
  ProductsServicesFilters,
  type TypeFilter,
} from '@/components/products/ProductsServicesFilters';
import { ProductServiceCard } from '@/components/products/ProductServiceCard';
import { AddProductServiceSheet } from '@/components/products/AddProductServiceSheet';

export default function ProductsServices() {
  const { toast } = useToast();
  const navigate = useNavigate();
  const { products, teams, loading, reload } = useProducts();
  const { remove } = useProductMutations();
  const { setCurrentProduct, product: current } = useCurrentProduct();

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<ProductSummary | null>(null);

  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [search, setSearch] = useState('');

  const productIds = useMemo(() => products.map((p) => p.id), [products]);
  const { metrics } = useProductsWithMetrics(productIds);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (typeFilter !== 'all' && p.type !== typeFilter) return false;
      if (q) {
        const haystack = `${p.name} ${p.description ?? ''}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [products, typeFilter, search]);

  const defaultTeamId = teams[0]?.id ?? current?.portfolio.team.id ?? null;

  function openCreate() {
    setEditing(null);
    setSheetOpen(true);
  }

  function openEdit(product: ProductSummary) {
    setEditing(product);
    setSheetOpen(true);
  }

  async function handleDelete(product: ProductSummary) {
    if (!window.confirm(`Delete "${product.name}"? This will not remove its GTM artefacts.`)) return;
    try {
      await remove(product.id);
      toast({ title: 'Deleted', description: product.name });
      reload();
    } catch (err) {
      console.error(err);
      toast({ title: 'Error', description: 'Failed to delete', variant: 'destructive' });
    }
  }

  function handleOpen(product: ProductSummary) {
    if (!product.gtm_hq_enabled) {
      toast({
        title: 'GTM HQ disabled',
        description: 'Enable GTM HQ for this item from the kebab menu to view its workspace.',
      });
      return;
    }
    if (product.id !== current?.id) {
      setCurrentProduct({
        id: product.id,
        name: product.name,
        description: product.description,
        portfolio: {
          id: current?.portfolio.id ?? '',
          name: current?.portfolio.name ?? '',
          team: {
            id: product.team_id ?? current?.portfolio.team.id ?? '',
            name: current?.portfolio.team.name ?? '',
            organization: {
              id: current?.portfolio.team.organization.id ?? '',
              name: current?.portfolio.team.organization.name ?? '',
            },
          },
        },
      } as any);
    }
    navigate('/gtm-hq');
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <SettingsPageHeader
          title="Products & Services"
          subtitle="Define the products and services your GTM strategy is built around."
        />
        <Button onClick={openCreate} className="shrink-0">
          <Plus className="h-4 w-4 mr-2" />
          Add item
        </Button>
      </div>

      <ProductsServicesMetrics products={products} />

      <ProductsServicesFilters
        typeFilter={typeFilter}
        onTypeChange={setTypeFilter}
        search={search}
        onSearchChange={setSearch}
      />

      {products.length === 0 ? (
        <EmptyState onCreate={openCreate} />
      ) : filtered.length === 0 ? (
        <FilterEmptyState />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((product) => (
            <ProductServiceCard
              key={product.id}
              product={product}
              metrics={metrics.get(product.id) ?? {
                personasCount: 0,
                messagingReadiness: 0,
                hasAnyArtefact: false,
              }}
              onOpen={() => handleOpen(product)}
              onEdit={() => openEdit(product)}
              onDelete={() => handleDelete(product)}
            />
          ))}
        </div>
      )}

      <AddProductServiceSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        editing={editing}
        defaultTeamId={defaultTeamId}
        onSuccess={() => reload()}
      />
    </div>
  );
}

function EmptyState({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-16 rounded-ds-16 border border-dashed border-border bg-[#F8F8FF]">
      <span className="flex h-14 w-14 items-center justify-center rounded-ds-12 bg-corp-violet-light text-corp-accent mb-4">
        <Package className="h-6 w-6" />
      </span>
      <h3 className="text-[16px] font-semibold text-foreground">No products or services yet</h3>
      <p className="text-[13px] text-muted-foreground mt-1 max-w-sm">
        Add your first product or service to start building its GTM strategy.
      </p>
      <Button onClick={onCreate} className="mt-5">
        <Plus className="h-4 w-4 mr-2" />
        Add item
      </Button>
    </div>
  );
}

function FilterEmptyState() {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 rounded-ds-16 border border-dashed border-border bg-[#F8F8FF]">
      <p className="text-[14px] text-foreground font-medium">No items match your filters</p>
      <p className="text-[12px] text-muted-foreground mt-1">Try clearing the search or status filter.</p>
    </div>
  );
}
