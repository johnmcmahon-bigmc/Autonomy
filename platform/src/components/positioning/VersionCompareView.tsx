import { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { History, GitBranch, ArrowRight } from '@/components/icons/ds';
import { cn } from '@/lib/utils';

export interface PositioningVersionSummary {
  id: string;
  label: string;
  description?: string;
  category: string;
  targetBuyer: string;
  differentiation: string;
  proofOrWhyNow: string;
  active?: boolean;
}

export interface VersionCompareViewProps {
  versions?: PositioningVersionSummary[];
  className?: string;
}

const DEFAULT_VERSIONS: PositioningVersionSummary[] = [
  {
    id: 'v1',
    label: 'v1 — Founder Draft',
    description: 'Earliest narrative, founder-written.',
    category: 'GTM automation tool',
    targetBuyer: 'Marketing leaders',
    differentiation: 'AI-generated content + workflows',
    proofOrWhyNow: 'Anecdotal: 3 design-partner stories',
  },
  {
    id: 'v2',
    label: 'v2 — ICP-Aligned',
    description: 'Rewritten against ICP signals and personas.',
    category: 'GTM Intelligence Platform',
    targetBuyer: 'Mid-market + enterprise GTM leaders',
    differentiation: 'AI-native, end-to-end coverage from strategy to activation',
    proofOrWhyNow: 'Closed-won pattern across 12 deals + analyst signal',
    active: true,
  },
  {
    id: 'v3',
    label: 'v3 — Sales-Tested',
    description: 'Refined after 22 sales calls with the new positioning.',
    category: 'AI-Native GTM Operating System',
    targetBuyer: 'Revenue + marketing leaders at scaling SaaS',
    differentiation: 'Unifies strategy with activation; AI agents ship the work',
    proofOrWhyNow: 'AI maturity + speed-to-market pressure; 4 customer references',
  },
];

const ROWS: Array<{ key: keyof PositioningVersionSummary; label: string }> = [
  { key: 'category', label: 'Category' },
  { key: 'targetBuyer', label: 'Target buyer' },
  { key: 'differentiation', label: 'Differentiation' },
  { key: 'proofOrWhyNow', label: 'Proof / Why now' },
];

export function VersionCompareView({ versions = DEFAULT_VERSIONS, className }: VersionCompareViewProps) {
  const [highlight, setHighlight] = useState(true);
  const [leftId, setLeftId] = useState(versions[0].id);
  const [rightId, setRightId] = useState(versions[versions.length - 1].id);

  const left = versions.find((v) => v.id === leftId) ?? versions[0];
  const right = versions.find((v) => v.id === rightId) ?? versions[versions.length - 1];

  return (
    <Card className={cn('p-5 space-y-4', className)}>
      <header className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <div className="flex items-center gap-2">
            <GitBranch className="h-3.5 w-3.5 text-[#594CE8]" />
            <p className="text-[10px] uppercase tracking-[0.12em] font-[700] text-[#594CE8]">Version compare</p>
          </div>
          <h3 className="text-base font-[700] tracking-tight text-foreground mt-1">
            How your positioning has evolved
          </h3>
        </div>
        <label className="flex items-center gap-2 text-xs text-corp-violet-dark3 cursor-pointer">
          <input
            type="checkbox"
            checked={highlight}
            onChange={(e) => setHighlight(e.target.checked)}
            className="h-3.5 w-3.5"
          />
          Highlight changes
        </label>
      </header>

      <div className="flex items-center gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 flex-wrap">
          {versions.map((v) => (
            <button
              key={v.id}
              onClick={() => setLeftId(v.id)}
              className={cn(
                'rounded-full px-2.5 py-1 text-[11px] font-[600] transition-colors',
                leftId === v.id
                  ? 'bg-[#594CE8] text-[#F8F8FF]'
                  : 'bg-corp-violet-white2 text-corp-violet-dark3 hover:bg-corp-violet-light',
              )}
            >
              {v.label}
            </button>
          ))}
        </div>
        <ArrowRight className="h-3.5 w-3.5 text-corp-violet-dark3" />
        <div className="flex items-center gap-1.5 flex-wrap">
          {versions.map((v) => (
            <button
              key={v.id}
              onClick={() => setRightId(v.id)}
              className={cn(
                'rounded-full px-2.5 py-1 text-[11px] font-[600] transition-colors',
                rightId === v.id
                  ? 'bg-[#0D4BA8] text-[#F8F8FF]'
                  : 'bg-corp-violet-white2 text-corp-violet-dark3 hover:bg-corp-violet-light',
              )}
            >
              {v.label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border">
              <th className="text-left text-[10px] uppercase tracking-[0.1em] font-[700] text-corp-violet-dark3 pb-3 pr-3 w-1/4">
                Dimension
              </th>
              <th className="text-left text-[10px] uppercase tracking-[0.1em] font-[700] text-[#594CE8] pb-3 px-3">
                {left.label}
              </th>
              <th className="text-left text-[10px] uppercase tracking-[0.1em] font-[700] text-[#0D4BA8] pb-3 pl-3">
                {right.label}
              </th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((row) => {
              const leftValue = left[row.key] as string;
              const rightValue = right[row.key] as string;
              const changed = highlight && leftValue !== rightValue;
              return (
                <tr key={row.key} className="border-b border-border last:border-b-0">
                  <td className="py-3 pr-3 align-top">
                    <span className="text-sm font-[700] text-foreground">{row.label}</span>
                  </td>
                  <td className={cn('py-3 px-3 align-top', changed && 'bg-[#594CE8]/5')}>
                    <span className="text-xs text-foreground leading-relaxed">{leftValue}</span>
                  </td>
                  <td className={cn('py-3 pl-3 align-top', changed && 'bg-[#53C59D]/8')}>
                    <span className="text-xs text-foreground leading-relaxed">{rightValue}</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <footer className="flex items-center justify-between gap-2 pt-3 border-t border-border">
        <p className="text-xs text-corp-violet-dark3">
          Active version: <span className="font-[700] text-foreground">{versions.find((v) => v.active)?.label ?? '—'}</span>
        </p>
        <Button variant="outline" size="sm">
          <History className="h-3.5 w-3.5 mr-1.5" />
          Restore selected
        </Button>
      </footer>
    </Card>
  );
}
