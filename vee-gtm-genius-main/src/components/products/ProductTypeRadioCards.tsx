import { cn } from '@/lib/utils';
import { Package, Briefcase } from '@/components/icons/ds';
import { Check } from 'lucide-react';
import type { ProductItemType } from '@/hooks/useProducts';

interface Props {
  value: ProductItemType;
  onChange: (next: ProductItemType) => void;
}

const OPTIONS: {
  value: ProductItemType;
  label: string;
  description: string;
  Icon: typeof Package;
}[] = [
  {
    value: 'product',
    label: 'Product',
    description: 'Tangible offerings, platforms or software solutions.',
    Icon: Package,
  },
  {
    value: 'service',
    label: 'Service',
    description: 'Consulting, advisory or professional services.',
    Icon: Briefcase,
  },
];

export function ProductTypeRadioCards({ value, onChange }: Props) {
  return (
    <div className="grid grid-cols-2 gap-4">
      {OPTIONS.map(({ value: v, label, description, Icon }) => {
        const selected = value === v;
        return (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(v)}
            className={cn(
              'relative flex flex-col items-center gap-3 rounded-ds-16 border p-6 text-center transition-all',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2',
              selected
                ? 'border-primary bg-corp-violet-light/40 shadow-card'
                : 'border-border bg-[#F8F8FF] hover:border-corp-accent/40',
            )}
          >
            <span
              className={cn(
                'absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded border-2 transition-colors',
                selected
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-background',
              )}
            >
              {selected && <Check className="h-3 w-3" />}
            </span>
            <span
              className={cn(
                'flex h-14 w-14 items-center justify-center rounded-ds-12 transition-colors',
                selected ? 'bg-primary/10 text-primary' : 'bg-corp-violet-light text-corp-accent',
              )}
            >
              <Icon className="h-7 w-7" />
            </span>
            <div>
              <div className="text-[15px] font-semibold text-foreground">{label}</div>
              <div className="text-[12px] text-muted-foreground mt-1 leading-relaxed">
                {description}
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
}
