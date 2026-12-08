import { cn } from '@/lib/utils';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { ArrowRight, Package, Briefcase, Check } from '@/components/icons/ds';
import { ProductCardKebabMenu } from './ProductCardKebabMenu';
import type { ProductSummary } from '@/hooks/useProducts';
import type { ProductMetrics } from '@/hooks/useProductsWithMetrics';

interface Props {
  product: ProductSummary;
  metrics: ProductMetrics;
  onOpen: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

function ownerInitials(name: string | null | undefined, email: string | null | undefined): string {
  const source = name?.trim() || email?.trim() || '';
  if (!source) return '?';
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return source.slice(0, 2).toUpperCase();
}

export function ProductServiceCard({ product, metrics, onOpen, onEdit, onDelete }: Props) {
  const TypeIcon = product.type === 'service' ? Briefcase : Package;
  const isActive = product.status === 'active';

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen();
        }
      }}
      className="group relative flex cursor-pointer flex-col gap-4 rounded-ds-16 border border-border bg-[#F8F8FF] p-5 shadow-card transition-shadow hover:shadow-card-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            'flex h-12 w-12 shrink-0 items-center justify-center rounded-ds-12',
            'bg-corp-violet-light text-corp-accent',
          )}
        >
          <TypeIcon className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-[16px] font-semibold text-foreground truncate">{product.name}</h3>
            <Badge variant="secondary" className="px-2 py-0 text-[10px] capitalize">
              {product.type}
            </Badge>
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold',
                isActive
                  ? 'bg-health-high-2/20 text-health-high-2'
                  : 'bg-corp-violet-light text-corp-violet-dark3',
              )}
            >
              <span
                className={cn(
                  'h-1.5 w-1.5 rounded-full',
                  isActive ? 'bg-health-high-2' : 'bg-corp-violet-dark3',
                )}
              />
              {isActive ? 'Active' : 'Draft'}
            </span>
          </div>
          {product.description && (
            <div
              className="text-[13px] text-muted-foreground mt-1 line-clamp-2 leading-relaxed"
              dangerouslySetInnerHTML={{ __html: product.description }}
            />
          )}
        </div>
        <div className="shrink-0">
          <ProductCardKebabMenu onEdit={onEdit} onDelete={onDelete} />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3 pt-2">
        <Metric value={String(metrics.personasCount)} label="Personas" />
        <Metric value={`${metrics.messagingReadiness}%`} label="Messaging readiness" />
        <Metric
          value={
            <span
              className={cn(
                'inline-flex items-center gap-1',
                product.gtm_hq_enabled
                  ? 'text-health-high-2'
                  : 'text-muted-foreground',
              )}
            >
              {product.gtm_hq_enabled ? (
                <>
                  <Check className="h-3.5 w-3.5" /> Yes
                </>
              ) : (
                '— No'
              )}
            </span>
          }
          label="Connected to GTM HQ"
        />
      </div>

      <div className="flex items-center justify-between gap-3 pt-3 border-t border-border/60">
        <div className="flex items-center gap-2 min-w-0">
          {product.owner ? (
            <>
              <Avatar className="h-6 w-6">
                {product.owner.avatar_url && (
                  <AvatarImage src={product.owner.avatar_url} alt={product.owner.display_name ?? ''} />
                )}
                <AvatarFallback className="text-[9px]">
                  {ownerInitials(product.owner.display_name, product.owner.email)}
                </AvatarFallback>
              </Avatar>
              <span className="text-[12px] text-muted-foreground truncate">
                Owned by {product.owner.display_name || product.owner.email}
              </span>
            </>
          ) : (
            <span className="text-[12px] text-muted-foreground">No owner assigned</span>
          )}
        </div>
        <span className="inline-flex h-7 w-7 items-center justify-center rounded-full text-corp-accent transition-colors group-hover:bg-corp-violet-light/60">
          <ArrowRight className="h-4 w-4" />
        </span>
      </div>
    </div>
  );
}

function Metric({ value, label }: { value: React.ReactNode; label: string }) {
  return (
    <div>
      <div className="text-[18px] font-semibold text-foreground leading-none">{value}</div>
      <div className="text-[11px] text-muted-foreground mt-1 leading-tight">{label}</div>
    </div>
  );
}
