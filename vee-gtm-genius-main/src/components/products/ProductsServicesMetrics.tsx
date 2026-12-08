import { StatCard } from '@/components/ui/stat-card';
import { Package, Briefcase, Link } from '@/components/icons/ds';
import { Layers } from 'lucide-react';
import type { ProductSummary } from '@/hooks/useProducts';

interface Props {
  products: ProductSummary[];
}

export function ProductsServicesMetrics({ products }: Props) {
  const total = products.length;
  const productCount = products.filter((p) => p.type === 'product').length;
  const serviceCount = products.filter((p) => p.type === 'service').length;
  const connected = products.filter((p) => p.gtm_hq_enabled).length;

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <StatCard
        eyebrow="Total items"
        value={total}
        footer="Across products and services"
        icon={<Layers className="h-4 w-4" />}
      />
      <StatCard
        eyebrow="Products"
        value={productCount}
        footer="Active and in development"
        icon={<Package className="h-4 w-4" />}
      />
      <StatCard
        eyebrow="Services"
        value={serviceCount}
        footer="Consulting and expertise offerings"
        icon={<Briefcase className="h-4 w-4" />}
      />
      <StatCard
        eyebrow="Connected to GTM HQ"
        value={connected}
        footer="Have active workspaces"
        icon={<Link className="h-4 w-4" />}
      />
    </div>
  );
}
