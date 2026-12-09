import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Package } from '@/components/icons/ds';
import { CategorySelect } from './CategorySelect';
import { OwnerSelect } from './OwnerSelect';
import type { ProductItemType } from '@/hooks/useProducts';

const DESCRIPTION_LIMIT = 300;

export interface ProductDetailsValue {
  name: string;
  category: string | null;
  description: string;
  owner_id: string | null;
  gtm_hq_enabled: boolean;
}

interface Props {
  type: ProductItemType;
  value: ProductDetailsValue;
  onChange: (next: ProductDetailsValue) => void;
}

export function ProductDetailsForm({ type, value, onChange }: Props) {
  const charsLeft = DESCRIPTION_LIMIT - value.description.length;
  const overLimit = charsLeft < 0;

  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <Label htmlFor="prod-name">Name</Label>
        <Input
          id="prod-name"
          placeholder={type === 'service' ? 'e.g. Strategic Advisory' : 'e.g. Octavia'}
          value={value.name}
          onChange={(e) => onChange({ ...value, name: e.target.value })}
        />
      </div>

      <div className="space-y-1.5">
        <Label>Category</Label>
        <CategorySelect
          value={value.category}
          onChange={(c) => onChange({ ...value, category: c })}
        />
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <Label htmlFor="prod-desc">Description</Label>
          <span
            className={`text-[11px] ${
              overLimit ? 'text-destructive' : 'text-muted-foreground'
            }`}
          >
            {value.description.length} / {DESCRIPTION_LIMIT}
          </span>
        </div>
        <Textarea
          id="prod-desc"
          placeholder={`Describe this ${type}…`}
          value={value.description}
          onChange={(e) => onChange({ ...value, description: e.target.value })}
          maxLength={DESCRIPTION_LIMIT + 50}
          className="border border-border bg-white min-h-[100px]"
        />
      </div>

      <div className="space-y-1.5">
        <Label>Owner</Label>
        <OwnerSelect
          value={value.owner_id}
          onChange={(o) => onChange({ ...value, owner_id: o })}
        />
      </div>

      <div className="flex items-start justify-between gap-4 rounded-ds-12 border border-border bg-[#F8F8FF] p-4">
        <div className="flex items-start gap-3 min-w-0">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-ds-8 bg-corp-violet-light text-corp-accent">
            <Package className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <div className="text-[14px] font-medium text-foreground">
              Create dedicated GTM HQ workspace for this item
            </div>
            <div className="text-[12px] text-muted-foreground mt-0.5 leading-relaxed">
              Generate personas, messaging and playbooks scoped to this {type}.
            </div>
          </div>
        </div>
        <Switch
          checked={value.gtm_hq_enabled}
          onCheckedChange={(c) => onChange({ ...value, gtm_hq_enabled: c })}
        />
      </div>
    </div>
  );
}

export const PRODUCT_DETAILS_LIMIT = DESCRIPTION_LIMIT;
