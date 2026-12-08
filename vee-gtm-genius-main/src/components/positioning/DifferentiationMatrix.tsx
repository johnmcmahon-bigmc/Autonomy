import { Card } from '@/components/ui/card';
import { Check, X } from '@/components/icons/ds';
import { cn } from '@/lib/utils';

export interface DifferentiationRow {
  dimension: string;
  veeAdvantage: 'strong' | 'moderate' | 'parity' | 'gap';
  veeNote: string;
  alternativeNote: string;
}

export interface DifferentiationMatrixProps {
  productName?: string;
  alternativeLabel?: string;
  rows?: DifferentiationRow[];
  className?: string;
}

const DEFAULT_ROWS: DifferentiationRow[] = [
  {
    dimension: 'Strategy intelligence',
    veeAdvantage: 'strong',
    veeNote: 'Generates GTM strategy from ICP, CRM and call evidence',
    alternativeNote: 'Manual canvases and disconnected docs',
  },
  {
    dimension: 'End-to-end coverage',
    veeAdvantage: 'strong',
    veeNote: 'Personas → positioning → messaging → battlecards → launch',
    alternativeNote: 'Point solution; only handles one stage',
  },
  {
    dimension: 'AI-powered execution',
    veeAdvantage: 'strong',
    veeNote: 'Agents activate every artefact across SDR, sales, launch',
    alternativeNote: 'AI bolted onto templates',
  },
  {
    dimension: 'Speed to value',
    veeAdvantage: 'strong',
    veeNote: 'GTM strategy + activation in days from connected data',
    alternativeNote: 'Weeks of consulting and template-filling',
  },
];

const ADV_TONE = {
  strong: { bg: 'bg-[#53C59D]/15', text: 'text-[#2E8B72]', icon: 'text-[#53C59D]', dot: 'bg-[#53C59D]' },
  moderate: { bg: 'bg-[#594CE8]/12', text: 'text-[#594CE8]', icon: 'text-[#594CE8]', dot: 'bg-[#594CE8]' },
  parity: { bg: 'bg-corp-violet-light', text: 'text-corp-violet-dark3', icon: 'text-corp-violet-dark3', dot: 'bg-corp-violet-gray2' },
  gap: { bg: 'bg-[#C91E1C]/8', text: 'text-[#C91E1C]', icon: 'text-[#C91E1C]', dot: 'bg-[#C91E1C]' },
} as const;

export function DifferentiationMatrix({
  productName = 'Vee',
  alternativeLabel = 'Generic GTM tools',
  rows = DEFAULT_ROWS,
  className,
}: DifferentiationMatrixProps) {
  return (
    <Card className={cn('p-5 space-y-4', className)}>
      <header>
        <p className="text-[10px] uppercase tracking-[0.12em] font-[700] text-corp-violet-dark3">Differentiation matrix</p>
        <h3 className="text-base font-[700] tracking-tight text-foreground">
          How {productName} compares against {alternativeLabel.toLowerCase()}
        </h3>
      </header>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border">
              <th className="text-left text-[10px] uppercase tracking-[0.1em] font-[700] text-corp-violet-dark3 pb-3 pr-3">
                Dimension
              </th>
              <th className="text-left text-[10px] uppercase tracking-[0.1em] font-[700] text-[#594CE8] pb-3 px-3">
                {productName}
              </th>
              <th className="text-left text-[10px] uppercase tracking-[0.1em] font-[700] text-corp-violet-dark3 pb-3 pl-3">
                {alternativeLabel}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const tone = ADV_TONE[row.veeAdvantage];
              return (
                <tr key={row.dimension} className="border-b border-border last:border-b-0">
                  <td className="py-3 pr-3 align-top">
                    <div className="flex items-center gap-2">
                      <span className={cn('h-1.5 w-1.5 rounded-full', tone.dot)} />
                      <span className="text-sm font-[700] text-foreground">{row.dimension}</span>
                    </div>
                  </td>
                  <td className="py-3 px-3 align-top">
                    <div className={cn('rounded-ds-8 border border-border bg-card p-2.5 flex items-start gap-2')}>
                      <Check className={cn('h-3.5 w-3.5 mt-0.5 shrink-0', tone.icon)} />
                      <span className="text-xs text-foreground leading-relaxed">{row.veeNote}</span>
                    </div>
                  </td>
                  <td className="py-3 pl-3 align-top">
                    <div className="rounded-ds-8 border border-dashed border-border bg-corp-violet-white2 dark:bg-corp-violet-black p-2.5 flex items-start gap-2">
                      <X className="h-3.5 w-3.5 mt-0.5 shrink-0 text-corp-violet-gray2" />
                      <span className="text-xs text-corp-violet-dark3 leading-relaxed">{row.alternativeNote}</span>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
