import { VeeActivity, VeeLayers, VeeShield, VeeTrendingUp } from '@/components/icons/VeeIcons';
import { CATEGORIES, type CategoryId } from '@/data/playbooks';

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  TrendingUp: VeeTrendingUp,
  Layers: VeeLayers,
  Shield: VeeShield,
  Activity: VeeActivity,
};

/** Color accents per category — subtle gradient backgrounds */
const CATEGORY_COLORS: Record<CategoryId, string> = {
  'sales-revenue':    'from-[#594CE8]/20 to-transparent',
  'product-strategy': 'from-[#0D4BA8]/20 to-transparent',
  'customer-success': 'from-[#52c49d]/20 to-transparent',
  'exec-operations':  'from-[#594CE8]/20 to-transparent',
};

const CATEGORY_ICON_BG: Record<CategoryId, string> = {
  'sales-revenue':    'bg-[#594CE8]/20 text-[#594CE8]',
  'product-strategy': 'bg-[#0D4BA8]/20 text-[#0D4BA8]',
  'customer-success': 'bg-[#52c49d]/20 text-[#52c49d]',
  'exec-operations':  'bg-[#594CE8]/20 text-[#594CE8]',
};

interface CategoryFilterProps {
  activeCategory: CategoryId | null;
  onSelect: (id: CategoryId | null) => void;
}

export function CategoryFilter({ activeCategory, onSelect }: CategoryFilterProps) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {CATEGORIES.map((cat) => {
        const Icon = ICON_MAP[cat.iconPlaceholder] ?? VeeActivity;
        const isActive = activeCategory === cat.id;

        return (
          <button
            key={cat.id}
            onClick={() => onSelect(isActive ? null : cat.id)}
            className={`
              group relative text-left rounded-ds-12 border p-4 transition-all duration-200
              ${isActive
                ? 'border-[#594CE8]/60 bg-[#594CE8]/10'
                : 'border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.06] hover:border-white/[0.15]'
              }
            `}
          >
            <div className={`w-10 h-10 rounded-ds-8 flex items-center justify-center mb-3 ${CATEGORY_ICON_BG[cat.id]}`}>
              <Icon className="w-5 h-5" />
            </div>
            <p className="text-sm font-medium text-corp-violet-white/90">{cat.label}</p>
          </button>
        );
      })}
    </div>
  );
}
