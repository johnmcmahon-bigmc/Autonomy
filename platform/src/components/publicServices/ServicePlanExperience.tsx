import { useState } from 'react';
import {
  AlertTriangle, CheckCircle2, ChevronDown, HelpCircle, RefreshCw, Sparkles,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  LightTooltipContent, Tooltip, TooltipProvider, TooltipTrigger,
} from '@/components/ui/tooltip';
import type { ServiceGenerationRun, ServicePlan } from '@/hooks/useServiceCreationJourney';
import {
  presentServicePlanItem,
  type ServicePlanSectionKind,
} from '@/lib/servicePlanPresentation';
import { cn } from '@/lib/utils';

interface Props {
  plan: ServicePlan;
  generation: ServiceGenerationRun | null;
  regenerating: boolean;
  onRegenerate: () => void;
}

const SECTIONS: Array<{
  key: ServicePlanSectionKind;
  title: string;
  help: string;
  items: (plan: ServicePlan) => unknown[] | undefined;
}> = [
  {
    key: 'stages',
    title: 'Service stages',
    help: 'The major stages the service must move through from the first report to resolution and closure.',
    items: (plan) => plan.stages,
  },
  {
    key: 'facts',
    title: 'Required information',
    help: 'The information needed to make decisions and complete the service, including how it should be obtained rather than simply asking the resident.',
    items: (plan) => plan.facts,
  },
  {
    key: 'timers',
    title: 'Timers and deadlines',
    help: 'Statutory, policy and operational timescales that the service must track, evidence and escalate.',
    items: (plan) => plan.timers,
  },
  {
    key: 'systemUses',
    title: 'How systems support the service',
    help: 'The business purpose of MRI Housing, Autonomy, GOV.UK Notify and any other selected systems. Technical connector and capability details remain available below.',
    items: (plan) => plan.systemUses,
  },
  {
    key: 'evidenceRequirements',
    title: 'Evidence and uploads',
    help: 'Evidence the resident or staff may provide, with accessible alternatives where a photo, video or document cannot be supplied.',
    items: (plan) => plan.evidenceRequirements,
  },
  {
    key: 'humanReviewConditions',
    title: 'When a person must step in',
    help: 'Conditions where policy, risk or uncertainty means that an accountable member of staff must review or decide the next action.',
    items: (plan) => plan.humanReviewConditions,
  },
  {
    key: 'residentInteractions',
    title: 'Resident experience',
    help: 'The screens and interactions a resident should experience, including safety checks, property confirmation, evidence upload, appointments, updates and progressive verification.',
    items: (plan) => plan.residentExperience?.components,
  },
  {
    key: 'authenticationRecommendations',
    title: 'Authentication and record access',
    help: 'Where residents can proceed openly, where contact verification is enough, and where protected information requires identity or record-level verification.',
    items: (plan) => plan.authenticationRecommendations,
  },
];

export function ServicePlanExperience({ plan, generation, regenerating, onRegenerate }: Props) {
  const quality = generation?.quality_score;
  const qualityIssues = generation?.quality_issues ?? [];
  const residentComponents = plan.residentExperience?.components ?? [];

  return (
    <div className="space-y-5">
      <div className="service-section-hero p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="service-section-hero-icon flex h-10 w-10 shrink-0 items-center justify-center rounded-ds-10">
              <Sparkles className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-lg font-semibold text-white">Service plan</h2>
              <p className="mt-1 max-w-3xl text-sm leading-6 text-white/75">
                A business-facing view of how the service should work. Technical mappings and the evidence behind each recommendation are available without dominating the page.
              </p>
            </div>
          </div>
          <Button variant="outline" onClick={onRegenerate} disabled={regenerating}>
            <RefreshCw className={cn('mr-2 h-4 w-4', regenerating && 'animate-spin')} />
            Regenerate service plan
          </Button>
        </div>
      </div>


      <PlanSummary plan={plan} />
      <QualityBanner quality={quality} issues={qualityIssues} residentComponents={residentComponents.length} />
      <GenerationAudit generation={generation} />

      <div className="space-y-3">
        {SECTIONS.map((section) => (
          <PlanCollection
            key={section.key}
            kind={section.key}
            title={section.title}
            help={section.help}
            items={section.items(plan)}
            explanation={sectionExplanation(generation, section.key)}
          />
        ))}
      </div>
    </div>
  );
}

function PlanSummary({ plan }: { plan: ServicePlan }) {
  const metrics = [
    ['Stages', plan.stages?.length ?? 0],
    ['Information', plan.facts?.length ?? 0],
    ['Connectors', plan.systemUses?.length ?? 0],
    ['Resident interactions', plan.residentExperience?.components?.length ?? 0],
    ['Evidence', plan.evidenceRequirements?.length ?? 0],
    ['Human reviews', plan.humanReviewConditions?.length ?? 0],
  ] as const;

  return (
    <Card className="border border-mt-border bg-white/95 p-5 shadow-card">
      <h2 className="text-lg font-semibold text-mt-ink">Proposed service</h2>
      <p className="mt-2 max-w-4xl text-sm leading-6 text-mt-ink-muted">
        {plan.summary || 'A structured service plan has been generated.'}
      </p>
      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {metrics.map(([label, value]) => (
          <div key={label} className="rounded-ds-10 bg-mt-surface-sunken p-3 text-center">
            <p className="font-serif text-2xl text-mt-ink">{value}</p>
            <p className="mt-1 text-[10px] uppercase tracking-wide text-mt-ink-muted">{label}</p>
          </div>
        ))}
      </div>
    </Card>
  );
}

function QualityBanner({ quality, issues, residentComponents }: {
  quality?: number | null;
  issues: unknown[];
  residentComponents: number;
}) {
  const assessed = typeof quality === 'number';
  const blocked = residentComponents === 0 || (assessed && quality < 80);
  const Icon = !assessed || blocked ? AlertTriangle : CheckCircle2;
  return (
    <Card className={cn(
      'border p-4 shadow-card',
      !assessed ? 'border-mt-border bg-white' : blocked ? 'border-amber-300 bg-amber-50' : 'border-mt-accent/20 bg-mt-50',
    )}>
      <div className="flex items-start gap-3">
        <Icon className={cn('mt-0.5 h-5 w-5 shrink-0', !assessed ? 'text-mt-ink-subtle' : blocked ? 'text-amber-800' : 'text-mt-accent')} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-semibold text-mt-ink">
              {!assessed ? 'Quality evidence is not available for this earlier plan' : blocked ? 'This plan needs further work' : 'Generation completeness checks passed'}
            </p>
            {assessed && <Badge variant="outline">{quality}/100 generation</Badge>}
          </div>
          {!assessed && <p className="mt-2 text-xs leading-5 text-mt-ink-muted">Regenerate with Service Architect v2 to assess source coverage, system use and the completeness of the resident journey.</p>}
          {residentComponents === 0 && (
            <p className="mt-2 text-xs leading-5 text-amber-950">
              A resident-facing service cannot be ready with no resident interactions. Regenerate after checking the linked sources and system configuration.
            </p>
          )}
          {issues.length > 0 && (
            <ul className="mt-2 space-y-1 text-xs leading-5 text-mt-ink-muted">
              {issues.slice(0, 5).map((issue, index) => (
                <li key={index}>• {businessText(issue)}</li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Card>
  );
}

function PlanCollection({ kind, title, help, items, explanation }: {
  kind: ServicePlanSectionKind;
  title: string;
  help: string;
  items?: unknown[];
  explanation?: unknown;
}) {
  const [open, setOpen] = useState(kind === 'residentInteractions');
  const [showReason, setShowReason] = useState(false);
  const [showTechnical, setShowTechnical] = useState(false);
  const presented = (items ?? []).slice(0, 20).map((item, index) => presentServicePlanItem(kind, item, index));
  const residentGap = kind === 'residentInteractions' && presented.length === 0;

  return (
    <Card className="overflow-hidden border border-mt-border bg-white/95 shadow-card">
      <button type="button" onClick={() => setOpen((value) => !value)} className="flex w-full items-start gap-3 p-4 text-left hover:bg-mt-surface-sunken sm:p-5">
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2"><span className="text-sm font-semibold text-mt-ink">{title}</span><Badge variant="outline">{presented.length}</Badge></span>
          <span className="mt-1 block max-w-4xl text-xs leading-5 text-mt-ink-muted">{help}</span>
        </span>
        <ChevronDown className={cn('mt-1 h-4 w-4 shrink-0 text-mt-ink-muted transition-transform', open && 'rotate-180')} />
      </button>
      <AnimatedDisclosure open={open}>
        <div className="border-t border-mt-border p-4 sm:p-5">
          {presented.length ? (
            <ul className="space-y-2">
              {presented.map((item, index) => (
                <li key={index} className="rounded-ds-8 bg-mt-surface-sunken px-3 py-2.5">
                  <p className="text-xs font-semibold leading-5 text-mt-ink">{item.title}</p>
                  {item.description && <p className="mt-1 text-xs leading-5 text-mt-ink-muted">{item.description}</p>}
                  {item.details.length > 0 && <ul className="mt-2 space-y-1 text-xs leading-5 text-mt-ink">{item.details.map((detail) => <li key={detail}>• {detail}</li>)}</ul>}
                </li>
              ))}
            </ul>
          ) : residentGap ? (
            <div className="rounded-ds-10 border border-amber-300 bg-amber-50 p-3"><p className="text-xs font-semibold text-amber-950">No resident experience was proposed</p><p className="mt-1 text-xs leading-5 text-amber-900">This is a blocking quality issue, not a valid empty state. The plan should cover the resident journey from reporting through updates and completion.</p></div>
          ) : <p className="text-xs text-mt-ink-muted">Nothing has been proposed for this part of the service.</p>}

          <div className="mt-4 flex flex-wrap gap-2 border-t border-mt-border pt-3">
            <DisclosureButton open={showReason} onClick={() => setShowReason((value) => !value)}>How Autonomy reached this</DisclosureButton>
            <DisclosureButton open={showTechnical} onClick={() => setShowTechnical((value) => !value)}>Technical details</DisclosureButton>
          </div>
          <AnimatedDisclosure open={showReason}><div className="mt-3 rounded-ds-10 border border-mt-accent/15 bg-mt-50 p-3 text-xs leading-5 text-mt-ink">{explanation ? <Explanation value={explanation} /> : <p className="text-mt-ink-muted">No section-specific explanation was retained for this earlier generation. Regenerate to create one.</p>}</div></AnimatedDisclosure>
          <AnimatedDisclosure open={showTechnical}><pre className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap rounded-ds-10 bg-[#111827] p-3 text-[11px] leading-5 text-white">{JSON.stringify(items ?? [], null, 2)}</pre></AnimatedDisclosure>
        </div>
      </AnimatedDisclosure>
    </Card>
  );
}

function GenerationAudit({ generation }: { generation: ServiceGenerationRun | null }) {
  const [open, setOpen] = useState(false);
  if (!generation) return null;
  const sources = generation.source_coverage ?? [];
  const systems = generation.system_coverage ?? [];

  return (
    <Card className="overflow-hidden border border-mt-border bg-white/95 shadow-card">
      <button type="button" onClick={() => setOpen((value) => !value)} className="flex w-full items-center gap-3 p-4 text-left hover:bg-mt-surface-sunken">
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-mt-ink">How this plan was created</span>
          <span className="mt-1 block text-xs leading-5 text-mt-ink-muted">
            Review the governing sources and systems considered, quality checks, exact prompts and final model output.
          </span>
        </span>
        <ChevronDown className={cn('h-4 w-4 shrink-0 text-mt-ink-muted transition-transform', open && 'rotate-180')} />
      </button>
      <AnimatedDisclosure open={open}>
        <div className="space-y-4 border-t border-mt-border p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Coverage title="Governing sources" values={sources} />
            <Coverage title="Systems considered" values={systems} />
          </div>
          {generation.generation_explanation && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-mt-ink-muted">Generation assessment</p>
              <div className="mt-2 rounded-ds-10 bg-mt-surface-sunken p-3 text-xs leading-5 text-mt-ink">
                <Explanation value={generation.generation_explanation} compact />
              </div>
            </div>
          )}
          <Prompt title="System prompt" value={generation.system_prompt} />
          <Prompt title="User prompt" value={generation.user_prompt} />
          <details>
            <summary className="cursor-pointer text-xs font-semibold text-mt-accent">Final technical model output</summary>
            <pre className="mt-2 max-h-96 overflow-auto whitespace-pre-wrap rounded-ds-10 bg-[#111827] p-3 text-[11px] leading-5 text-white">
              {JSON.stringify(generation.raw_response ?? generation.service_plan, null, 2)}
            </pre>
          </details>
          <p className="text-[11px] text-mt-ink-muted">
            Model: {generation.model_name || 'Not recorded'} · Prompt: {generation.prompt_version || 'Not recorded'} · Revision passes: {generation.revision_count ?? 0}
          </p>
        </div>
      </AnimatedDisclosure>
    </Card>
  );
}

function Coverage({ title, values }: { title: string; values: unknown[] }) {
  return (
    <div className="rounded-ds-10 border border-mt-border p-3">
      <p className="text-xs font-semibold text-mt-ink">{title}</p>
      {values.length ? (
        <ul className="mt-2 space-y-1 text-xs leading-5 text-mt-ink-muted">
          {values.map((value, index) => {
            const row = asObject(value);
            const covered = row.covered !== false;
            return (
              <li key={index} className="flex items-start gap-2">
                <span className={cn('mt-1 h-2 w-2 shrink-0 rounded-full', covered ? 'bg-mt-accent' : 'bg-amber-500')} />
                <span>{businessText(value)}</span>
              </li>
            );
          })}
        </ul>
      ) : <p className="mt-2 text-xs text-mt-ink-muted">Coverage was not recorded for this generation.</p>}
    </div>
  );
}

function Prompt({ title, value }: { title: string; value?: string | null }) {
  if (!value) return null;
  return (
    <details>
      <summary className="cursor-pointer text-xs font-semibold text-mt-accent">{title}</summary>
      <pre className="mt-2 max-h-96 overflow-auto whitespace-pre-wrap rounded-ds-10 bg-mt-surface-sunken p-3 text-[11px] leading-5 text-mt-ink">
        {value}
      </pre>
    </details>
  );
}

function HelpTip({ text }: { text: string }) {
  return (
    <TooltipProvider delayDuration={150}>
      <Tooltip>
        <TooltipTrigger asChild>
          <button type="button" aria-label="Explain this section" className="rounded-full p-1 text-mt-ink-subtle hover:bg-mt-surface-sunken hover:text-mt-accent">
            <HelpCircle className="h-4 w-4" />
          </button>
        </TooltipTrigger>
        <LightTooltipContent side="left">{text}</LightTooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

function DisclosureButton({ open, onClick, children }: { open: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex items-center gap-1.5 text-xs font-semibold text-mt-accent hover:underline">
      {children}
      <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', open && 'rotate-180')} />
    </button>
  );
}

function AnimatedDisclosure({ open, children }: { open: boolean; children: React.ReactNode }) {
  return (
    <div className={cn('grid transition-[grid-template-rows,opacity] duration-200 ease-out', open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0')}>
      <div className="overflow-hidden">{children}</div>
    </div>
  );
}

function Explanation({ value, compact = false }: { value: unknown; compact?: boolean }) {
  if (typeof value === 'string') return <p>{value}</p>;
  if (Array.isArray(value)) return <ul className="space-y-1">{value.slice(0, compact ? 8 : 15).map((item, index) => <li key={index}>• {businessText(item)}</li>)}</ul>;
  const row = asObject(value);
  const preferred = ['summary', 'rationale', 'why', 'evidence', 'sources', 'systems', 'assumptions', 'confidence'];
  const entries = preferred.filter((key) => row[key] !== undefined).map((key) => [key, row[key]] as const);
  if (!entries.length) return <p>{businessText(value)}</p>;
  return (
    <div className="space-y-2">
      {entries.map(([key, item]) => (
        <div key={key}>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-mt-ink-muted">{key.replace(/([A-Z])/g, ' $1')}</p>
          <p className="mt-0.5">{businessText(item)}</p>
        </div>
      ))}
    </div>
  );
}

function sectionExplanation(generation: ServiceGenerationRun | null, key: string): unknown {
  const explanation = asObject(generation?.generation_explanation);
  const sections = asObject(explanation.sections);
  return sections[key] ?? asObject(generation?.service_plan.explanations)[key];
}

function businessText(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) return value.map(businessText).filter(Boolean).join(' · ');
  const row = asObject(value);
  const direct = ['message', 'summary', 'title', 'name', 'label', 'reason', 'description', 'systemName', 'sourceTitle']
    .map((key) => row[key])
    .find((item) => typeof item === 'string' && item.trim());
  if (typeof direct === 'string') return direct;
  return Object.entries(row)
    .filter(([, item]) => typeof item === 'string' || typeof item === 'number' || typeof item === 'boolean')
    .map(([key, item]) => `${key.replace(/([A-Z])/g, ' $1')}: ${String(item)}`)
    .join(' · ');
}

function asObject(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}
