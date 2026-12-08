import {
  GradientHero,
  HeroBadge,
  HERO_LIGHT_PRIMARY,
  HERO_LIGHT_SECONDARY,
} from '@/components/ui/gradient-hero';
import { Wand2, Plus, Users, Brain, History } from '@/components/icons/ds';
import { FileDown } from 'lucide-react';

// ICP hero — light AgentStore-styled banner with title, status badges,
// inline action buttons and the bottom strip of snapshot metrics. The
// hero owns every navigation-level action for the ICP page so the action
// bar is consistent across GTM HQ surfaces (mirrors PositioningCanvas).

interface ICPFitEngineHeroProps {
  /** 0–100 ICP completeness. */
  completeness: number;
  /** Display name of the current ICP (e.g. "Enterprise SaaS Companies"). */
  icpName: string;
  /** Short strategic chips under the title. */
  strategicChips: string[];
  /** Number of addressable accounts (e.g. 24_600 → "24.6K"). */
  addressableAccounts?: number;
  /** Win-rate uplift vs non-ICP (percent). */
  winRateUplift?: number;
  /** Agents that consume the ICP. */
  agentsPowered?: number;
  /** Market fit score 0–100. */
  marketFit?: number;
  /** Open the AI improvement / regeneration modal. */
  onRegenerate?: () => void;
  /** Open the evidence drawer. */
  onEvidence?: () => void;
  /** Open the Create ICP dialog. */
  onCreate?: () => void;
  /** Export current ICP as PDF. */
  onExport?: () => void;
  /** Re-fetch the ICP data from the source of truth. */
  onRefresh?: () => void;
  /** When true, render a small "Saving…" indicator inline. */
  saving?: boolean;
}

function formatCount(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toString();
}

const DASH = '—';

export function ICPFitEngineHero({
  completeness,
  icpName,
  strategicChips,
  addressableAccounts,
  winRateUplift,
  agentsPowered,
  marketFit,
  onRegenerate,
  onEvidence,
  onCreate,
  onExport,
  onRefresh,
  saving,
}: ICPFitEngineHeroProps) {
  const status =
    completeness === 0
      ? 'missing'
      : completeness < 50
        ? 'stale'
        : completeness < 80
          ? 'needs_review'
          : 'healthy';
  const statusLabel =
    completeness === 0
      ? 'Not started'
      : completeness < 50
        ? 'Building'
        : completeness < 80
          ? 'Needs review'
          : 'Active';

  return (
    <GradientHero
      variant="light"
      eyebrow="GTM HQ · ICP Fit Engine"
      title="Ideal Customer Profile"
      description="Capture firmographics, tech stack, buying signals and psychographics so every agent targets the right buyer."
      ariaLabel="ICP Fit Engine"
      badges={
        <>
          <HeroBadge tone={status}>{statusLabel}</HeroBadge>
          <HeroBadge tone="neutral">
            <Users className="h-3 w-3" />
            {icpName}
          </HeroBadge>
          {strategicChips.slice(0, 3).map((chip) => (
            <HeroBadge key={chip} tone="neutral">
              {chip}
            </HeroBadge>
          ))}
        </>
      }
      actions={
        <>
          <button
            type="button"
            onClick={onRegenerate}
            disabled={!onRegenerate}
            className={HERO_LIGHT_PRIMARY}
          >
            <Wand2 className="h-3.5 w-3.5" />
            Regenerate with AI
          </button>
          <button
            type="button"
            onClick={onEvidence}
            disabled={!onEvidence}
            className={HERO_LIGHT_SECONDARY}
          >
            <Brain className="h-3.5 w-3.5" />
            Evidence
          </button>
          <button
            type="button"
            onClick={onCreate}
            disabled={!onCreate}
            className={HERO_LIGHT_SECONDARY}
          >
            <Plus className="h-3.5 w-3.5" />
            Create ICP
          </button>
          <button
            type="button"
            onClick={onExport}
            disabled={!onExport}
            className={HERO_LIGHT_SECONDARY}
          >
            <FileDown className="h-3.5 w-3.5" />
            Export
          </button>
          <button
            type="button"
            onClick={onRefresh}
            disabled={!onRefresh}
            className={HERO_LIGHT_SECONDARY}
          >
            <History className="h-3.5 w-3.5" />
            Refresh
          </button>
          {saving && (
            <span className="text-[11px] font-medium text-muted-foreground">Saving…</span>
          )}
        </>
      }
      metricsVariant="cards"
      metrics={[
        { label: 'Completeness', value: `${completeness}%` },
        { label: 'Market fit', value: marketFit !== undefined ? `${marketFit}/100` : DASH },
        {
          label: 'Addressable',
          value: addressableAccounts !== undefined ? formatCount(addressableAccounts) : DASH,
        },
        {
          label: 'Win-rate uplift',
          value: winRateUplift !== undefined ? `+${winRateUplift}%` : DASH,
        },
        {
          label: 'Agents powered',
          value: agentsPowered !== undefined ? agentsPowered.toString() : DASH,
        },
      ]}
      minHeight="min-h-[340px]"
    />
  );
}
