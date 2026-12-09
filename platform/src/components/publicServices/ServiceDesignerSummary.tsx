import { ChevronDown, Database, FileCog, FileText, KeyRound, MessageSquareText, Timer, Workflow, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import type { ServiceGenerationRun, ServicePlan } from '@/hooks/useServiceCreationJourney';
import { SERVICE_DESIGNER_SECTIONS, type ServiceDesignerSectionId } from '@/lib/serviceSetupLanguage';

const ICONS = {
  stages: Workflow,
  information: Database,
  decisions: FileText,
  timers: Timer,
  access: KeyRound,
  communications: MessageSquareText,
} satisfies Record<ServiceDesignerSectionId, typeof Workflow>;

export function ServiceDesignerDisclosure({ icon: Icon, title, helper, children }: { icon: LucideIcon; title: string; helper: string; children: ReactNode }) {
  return (
    <details className="group overflow-hidden rounded-ds-12 border border-mt-border/60 bg-white shadow-card">
      <summary className="flex cursor-pointer list-none items-start gap-3 px-4 py-4 sm:px-5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-ds-10 bg-mt-50 text-mt-accent"><Icon className="h-4 w-4" /></span>
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-semibold text-mt-ink">{title}</h3>
          <p className="mt-1 text-sm leading-6 text-mt-ink-muted">{helper}</p>
        </div>
        <ChevronDown className="mt-1 h-5 w-5 shrink-0 text-mt-ink-muted transition-transform group-open:rotate-180" />
      </summary>
      <div className="border-t border-mt-border/60 p-4 sm:p-5">{children}</div>
    </details>
  );
}

export function ServiceDesignerSummary({ plan }: { plan: ServicePlan }) {
  return (
    <div className="space-y-3">
      {SERVICE_DESIGNER_SECTIONS.map((section) => {
        const Icon = ICONS[section.id];
        return (
          <ServiceDesignerDisclosure key={section.id} icon={Icon} title={section.label} helper={section.helper}>
            <SectionBody id={section.id} plan={plan} />
          </ServiceDesignerDisclosure>
        );
      })}
    </div>
  );
}

export function ServiceTechnicalRationale({ plan, generation }: { plan: ServicePlan; generation?: ServiceGenerationRun | null }) {
  return (
    <ServiceDesignerDisclosure icon={FileCog} title="Technical Rationale" helper="Generation evidence, source coverage and technical provenance for this Service Design.">
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {generation?.model_name && <Badge variant="outline">{generation.model_name}</Badge>}
          {generation?.prompt_version && <Badge variant="outline">{generation.prompt_version}</Badge>}
          {typeof generation?.revision_count === 'number' && <Badge variant="outline">{generation.revision_count} corrective review{generation.revision_count === 1 ? '' : 's'}</Badge>}
        </div>
        {plan.explanations && Object.keys(plan.explanations).length > 0 ? (
          <pre className="max-h-72 overflow-auto rounded-ds-10 border border-mt-border/60 bg-mt-surface-sunken p-3 text-[11px] leading-5 text-mt-ink-muted">{JSON.stringify(plan.explanations, null, 2)}</pre>
        ) : <p className="text-sm text-mt-ink-muted">No technical rationale was recorded for this design.</p>}
      </div>
    </ServiceDesignerDisclosure>
  );
}

function SectionBody({ id, plan }: { id: ServiceDesignerSectionId; plan: ServicePlan }) {
  if (id === 'stages') return <Rows values={plan.stages ?? []} empty="No Service stages were proposed." />;
  if (id === 'information') return <InformationRows values={plan.facts ?? []} />;
  if (id === 'decisions') return <Rows values={[...(plan.policyChecks ?? []), ...((plan as any).decisions ?? [])]} empty="No policy-backed rules or organisational decisions were proposed." />;
  if (id === 'timers') return <Rows values={plan.timers ?? []} empty="No timers or deadlines were proposed." />;
  if (id === 'access') return <Rows values={plan.authenticationRecommendations ?? []} empty="No access or verification rules were proposed." />;
  return <Rows values={[...(plan.communications ?? []), ...(plan.humanReviewConditions ?? [])]} empty="No communications, exceptions or hand-offs were proposed." />;
}

function InformationRows({ values }: { values: Array<Record<string, unknown>> }) {
  if (!values.length) return <p className="text-sm text-mt-ink-muted">No information requirements were proposed.</p>;
  return (
    <div className="space-y-2">
      {values.map((value, index) => {
        const label = rowLabel(value, `Information ${index + 1}`);
        const method = String(value.acquisitionMethod ?? value.acquisition_method ?? (value.acquisition as any)?.mode ?? 'Unresolved').replace(/[_-]+/g, ' ');
        return (
          <Card key={`${label}-${index}`} className="border border-mt-border/60 bg-white p-3 shadow-none">
            <div className="flex flex-wrap items-start justify-between gap-3"><p className="text-sm font-semibold text-mt-ink">{label}</p><Badge variant="outline" className="capitalize">{method}</Badge></div>
            {(value.description || value.purpose || value.why) && <p className="mt-2 text-xs leading-5 text-mt-ink-muted">{String(value.description ?? value.purpose ?? value.why)}</p>}
          </Card>
        );
      })}
    </div>
  );
}

function Rows({ values, empty }: { values: Array<Record<string, unknown>>; empty: string }) {
  if (!values.length) return <p className="text-sm text-mt-ink-muted">{empty}</p>;
  return (
    <div className="space-y-2">
      {values.map((value, index) => {
        const label = rowLabel(value, `Item ${index + 1}`);
        const detail = value.description ?? value.purpose ?? value.why ?? value.rationale ?? value.reason ?? value.condition;
        return (
          <Card key={`${label}-${index}`} className="border border-mt-border/60 bg-white p-3 shadow-none">
            <p className="text-sm font-semibold text-mt-ink">{label}</p>
            {detail && <p className="mt-2 text-xs leading-5 text-mt-ink-muted">{String(detail)}</p>}
          </Card>
        );
      })}
    </div>
  );
}

function rowLabel(value: Record<string, unknown>, fallback: string) {
  return String(value.label ?? value.name ?? value.title ?? value.question ?? value.key ?? fallback).replace(/[_-]+/g, ' ');
}
