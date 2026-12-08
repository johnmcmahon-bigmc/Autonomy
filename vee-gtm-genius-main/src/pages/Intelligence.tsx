import { Brain, RotateCcw } from "@/components/icons/ds";
import { HelpCircleViolet } from "@/components/icons/HelpCircleViolet";
import { VeeCircleCheck } from '@/components/icons/VeeIcons';
import { SpeedIcon, BalanceIcon, CustomSparklesIcon } from '@/components/stars/canvas/icons/FlowIcons';
import { Button } from '@/components/ui/button';
import { LiquidGlassCard } from '@/components/ui/liquid-glass-card';
import { SettingsPageHeader } from '@/components/ui/settings-page-header';
import { cn } from '@/lib/utils';
import { getNodeLogo } from '@/lib/integrationIcons';
import {
  useIntelligenceSettings,
  type DefaultProvider,
  type DefaultTier,
} from '@/hooks/useIntelligenceSettings';
import { useAvailableModels } from '@/hooks/useAvailableModels';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import type { ModelOption } from '@/types/thinkNode';

// ── Constants ─────────────────────────────────────────────────────────────────

const PROVIDERS: Array<{ key: DefaultProvider; label: string; logoKey: string }> = [
  { key: 'openai',     label: 'OpenAI',     logoKey: 'OpenAI' },
  { key: 'google',     label: 'Google',     logoKey: 'Google Gemini' },
  { key: 'anthropic',  label: 'Anthropic',  logoKey: 'Anthropic' },
];

const TIER_META: Record<DefaultTier, {
  label: string;
  icon: React.ReactNode;
  colour: string;
  bgColour: string;
  purpose: string;
}> = {
  fast: {
    label: 'Fast',
    icon: <SpeedIcon className="w-5 h-5" color="currentColor" />,
    colour: '#0D4BA8',
    bgColour: '#ECF5FF',
    purpose: 'High-speed extraction and simple formatting tasks.',
  },
  balanced: {
    label: 'Balanced',
    icon: <BalanceIcon className="w-5 h-5" color="currentColor" />,
    colour: '#594CE8',
    bgColour: '#F5F3FF',
    purpose: 'Everyday reasoning, drafting, logic, and analysis.',
  },
  smart: {
    label: 'Smart',
    icon: <CustomSparklesIcon className="w-5 h-5" color="currentColor" />,
    colour: '#594CE8',
    bgColour: '#F5F3FF',
    purpose: 'Complex reasoning, long-form drafting, and deep synthesis.',
  },
};

const MetaLabel = ({ children }: { children: React.ReactNode }) => (
  <span className="text-[10px] font-black tracking-[0.15em] text-[#918EB1] uppercase select-none">
    {children}
  </span>
);

// ── Provider Card ─────────────────────────────────────────────────────────────

function ProviderCard({
  provider,
  selected,
  onClick,
}: {
  provider: (typeof PROVIDERS)[number];
  selected: boolean;
  onClick: () => void;
}) {
  const logoUrl = getNodeLogo(provider.logoKey);
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'relative flex flex-col items-center gap-2 rounded-ds-12 border p-4 transition-all w-full',
        selected
          ? 'border-[#594CE8] bg-[#F5F3FF] shadow-[0_0_0_1px_rgba(245,158,11,0.2)]'
          : 'border-border bg-white hover:border-[#594CE8]/40 hover:bg-[#F5F3FF]/30',
      )}
    >
      {selected && (
        <span className="absolute top-2 right-2 text-[#594CE8]">
          <VeeCircleCheck className="w-3.5 h-3.5" />
        </span>
      )}
      <div className="w-9 h-9 rounded-ds-12 bg-white border border-border/60 shadow-sm flex items-center justify-center overflow-hidden">
        {logoUrl ? (
          <img src={logoUrl} alt={provider.label} className="w-6 h-6 object-contain" />
        ) : (
          <Brain className="w-5 h-5 text-muted-foreground" />
        )}
      </div>
      <span className={cn('text-xs font-semibold transition-colors', selected ? 'text-[#594CE8]' : 'text-foreground')}>
        {provider.label}
      </span>
    </button>
  );
}

// ── Tier Card ─────────────────────────────────────────────────────────────────

function TierCard({
  tier,
  selected,
  model,
  onClick,
  isGlobalDefault,
}: {
  tier: DefaultTier;
  selected: boolean;
  model: ModelOption | undefined;
  onClick: () => void;
  isGlobalDefault: boolean;
}) {
  const meta = TIER_META[tier];

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        // overflow-hidden is mandatory so the tucked-in DEFAULT tab can
        // sit flush in the corner without spilling past the rounded edge.
        'relative overflow-hidden flex flex-col items-start gap-3 rounded-ds-12 border p-4 text-left transition-all w-full',
        selected
          ? `border-2 shadow-[0_0_0_1px_rgba(0,0,0,0.04)]`
          : 'border-border bg-white hover:border-border/80',
      )}
      style={selected ? {
        borderColor: meta.colour,
        backgroundColor: meta.bgColour,
        boxShadow: `0 0 0 1px ${meta.colour}30`,
      } : {}}
    >
      {/* DS §8.5 — tucked-in corner tab marking the workspace default tier. */}
      {isGlobalDefault && (
        <span
          className="absolute top-0 right-0 text-[9px] font-[800] uppercase tracking-widest px-2 py-0.5 rounded-bl-[8px] text-[#F8F8FF]"
          style={{ backgroundColor: meta.colour }}
        >
          Default
        </span>
      )}

      <div
        className="w-9 h-9 rounded-ds-12 flex items-center justify-center"
        style={{ backgroundColor: `${meta.colour}15`, color: meta.colour }}
      >
        {meta.icon}
      </div>

      <div className="flex-1">
        <p className="text-sm font-bold text-foreground">{meta.label}</p>
        {model && (
          <p className="text-xs text-muted-foreground mt-0.5">{model.displayName}</p>
        )}
        <p className="text-xs text-muted-foreground mt-1.5 leading-snug">{meta.purpose}</p>
      </div>
    </button>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function Intelligence() {
  const { settings, patch, reset } = useIntelligenceSettings();
  const { providerModels, source, isFetching, refetch } = useAvailableModels();

  const selectedProvider = PROVIDERS.find(p => p.key === settings.defaultProvider) ?? PROVIDERS[0];
  const selectedTierMeta = TIER_META[settings.defaultTier];
  const modelsForProvider = providerModels[settings.defaultProvider] ?? [];
  const selectedModel = modelsForProvider.find(m => m.tier === settings.defaultTier);

  return (
    <TooltipProvider delayDuration={200}>
      <div className="space-y-6">

        {/* Page Header — standardised per Settings UI Standardisation PRD §1.
            Reset button sits to the right of the header on the same row. */}
        <div className="flex items-end justify-between gap-4">
          <SettingsPageHeader
            title="Intelligence"
            subtitle="Set the AI policy for your entire workspace — which provider and which tier new automations default to."
          />
          <Button
            variant="ghost"
            size="sm"
            onClick={reset}
            className="gap-1.5 text-xs text-muted-foreground shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset to defaults
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">

          {/* ── Left: Main Settings (2/3 width) ───────────────────────────── */}
          <div className="col-span-1 md:col-span-2 space-y-6">

            {/* Section 1: Primary Provider */}
            <LiquidGlassCard className="p-5">
              <div className="flex items-center gap-2 mb-4">
                <MetaLabel>Primary AI Provider</MetaLabel>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <HelpCircleViolet className="w-3.5 h-3.5 cursor-help" />
                  </TooltipTrigger>
                  <TooltipContent className="text-xs max-w-[200px]">
                    New automations will default to this provider. You can always override per-node.
                  </TooltipContent>
                </Tooltip>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {PROVIDERS.map(p => (
                  <ProviderCard
                    key={p.key}
                    provider={p}
                    selected={settings.defaultProvider === p.key}
                    onClick={() => patch('defaultProvider', p.key)}
                  />
                ))}
              </div>
            </LiquidGlassCard>

            {/* Section 2: Default Model Tier */}
            <LiquidGlassCard className="p-5">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <MetaLabel>Default Model Tier</MetaLabel>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <HelpCircleViolet className="w-3.5 h-3.5 cursor-help" />
                    </TooltipTrigger>
                    <TooltipContent className="text-xs max-w-[220px]">
                      Tier selects the right model for the task type — not a specific version. Tiers stay consistent even as models are updated.
                    </TooltipContent>
                  </Tooltip>
                </div>
                <div className="flex items-center gap-2">
                  {/* Models are resolved live from the connected AI provider — a
                      manual refresh re-pulls the current roster on demand. */}
                  <span className="text-[10px] text-muted-foreground">
                    {source === 'gateway' ? 'Live models for' : 'Showing models for'}{' '}
                    <span className="font-semibold text-foreground">{selectedProvider.label}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => refetch()}
                    disabled={isFetching}
                    title="Refresh available models"
                    className="text-muted-foreground hover:text-foreground transition-colors disabled:opacity-50"
                  >
                    <RotateCcw className={cn('w-3 h-3', isFetching && 'animate-spin')} />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {(['fast', 'balanced', 'smart'] as DefaultTier[]).map(tier => (
                  <TierCard
                    key={tier}
                    tier={tier}
                    selected={settings.defaultTier === tier}
                    model={modelsForProvider.find(m => m.tier === tier)}
                    onClick={() => patch('defaultTier', tier)}
                    isGlobalDefault={settings.defaultTier === tier}
                  />
                ))}
              </div>
            </LiquidGlassCard>

          </div>

          {/* ── Right: Current Selection Summary (1/3 width) ──────────────── */}
          <div className="space-y-4">

            <LiquidGlassCard className="p-4">
              <MetaLabel>Current Default</MetaLabel>
              <div className="mt-3 space-y-2">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-ds-8 bg-white border border-border/60 shadow-sm flex items-center justify-center overflow-hidden">
                    {getNodeLogo(selectedProvider.logoKey) ? (
                      <img src={getNodeLogo(selectedProvider.logoKey)!} alt={selectedProvider.label} className="w-5 h-5 object-contain" />
                    ) : (
                      <Brain className="w-4 h-4 text-muted-foreground" />
                    )}
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-foreground">{selectedProvider.label}</p>
                    <p className="text-[10px] text-muted-foreground">{selectedModel?.displayName ?? '—'}</p>
                  </div>
                </div>
                <div
                  className="flex items-center gap-2 px-2.5 py-1.5 rounded-ds-8 border"
                  style={{
                    borderColor: `${selectedTierMeta.colour}30`,
                    backgroundColor: selectedTierMeta.bgColour,
                  }}
                >
                  <span style={{ color: selectedTierMeta.colour }}>{selectedTierMeta.icon}</span>
                  <span className="text-xs font-semibold" style={{ color: selectedTierMeta.colour }}>
                    {selectedTierMeta.label} Tier
                  </span>
                </div>
              </div>
            </LiquidGlassCard>

          </div>
        </div>
      </div>
    </TooltipProvider>
  );
}
