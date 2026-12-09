import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, CircleAlert, FileText } from 'lucide-react';
import { PremiumIconTile } from '@/components/autonomy/ui/PremiumServiceComponents';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ProcedureResidentExperienceSheet } from '@/components/publicServices/ProcedureResidentExperienceSheet';
import { CanvasIcon, ExperienceIcon } from '@/components/publicServices/ServiceActionIcons';
import type { AutonomyServiceProcedureSummary, AutonomyServiceRow } from '@/hooks/useAutonomyServices';
import { cn } from '@/lib/utils';

type Destination = 'canvas' | 'experience';

interface Props {
  service: AutonomyServiceRow;
  serviceAreaId: string;
  base: string;
  destination: Destination;
}

export function ServiceCanvasAction(props: Omit<Props, 'destination'>) {
  return <ServiceProcedureAction {...props} destination="canvas" />;
}

export function ServiceExperienceAction(props: Omit<Props, 'destination'>) {
  return <ServiceProcedureAction {...props} destination="experience" />;
}

export function orderedServiceProcedures(procedures: AutonomyServiceProcedureSummary[]) {
  return [...procedures].sort((a, b) =>
    Number(b.is_primary) - Number(a.is_primary)
    || a.display_order - b.display_order
    || a.name.localeCompare(b.name),
  );
}

function ServiceProcedureAction({ service, serviceAreaId, base, destination }: Props) {
  const procedures = useMemo(() => orderedServiceProcedures(service.procedures), [service.procedures]);
  const [chooserOpen, setChooserOpen] = useState(false);
  const [experienceProcedure, setExperienceProcedure] = useState<AutonomyServiceProcedureSummary | null>(null);
  const serviceAreaSlug = base.split('/').filter(Boolean).pop() ?? '';
  const Icon = destination === 'canvas' ? CanvasIcon : ExperienceIcon;
  const label = destination === 'canvas' ? 'Canvas' : 'Review experience';
  const unavailable = procedures.length === 0;

  function choose(procedure: AutonomyServiceProcedureSummary) {
    setChooserOpen(false);
    if (destination === 'experience') setExperienceProcedure(procedure);
  }

  if (unavailable) {
    return (
      <button
        type="button"
        disabled
        aria-label={`${label} is unavailable until a procedure is connected to ${service.name}`}
        title="Generate or attach a procedure first"
        className="autonomy-action-row flex w-full cursor-not-allowed items-center gap-3 px-3.5 py-2.5 text-left opacity-45"
      >
        <PremiumIconTile icon={<Icon />} />
        <span className="min-w-0 flex-1 text-sm font-semibold text-mt-ink">{label}</span>
        <CircleAlert className="h-4 w-4 shrink-0 text-mt-ink-subtle" />
      </button>
    );
  }

  if (procedures.length === 1 && destination === 'canvas') {
    return (
      <Link to={`${base}/procedures/${procedures[0].id}/canvas`} className="autonomy-action-row flex w-full items-center gap-3 px-3.5 py-2.5">
        <PremiumIconTile icon={<Icon />} />
        <span className="min-w-0 flex-1 text-sm font-semibold text-mt-ink">{label}</span>
        <ChevronRight className="h-4 w-4 shrink-0 text-mt-ink-subtle" />
      </Link>
    );
  }

  const openAction = () => {
    if (procedures.length === 1) choose(procedures[0]);
    else setChooserOpen(true);
  };

  return (
    <>
      <button type="button" onClick={openAction} className="autonomy-action-row flex w-full items-center gap-3 px-3.5 py-2.5 text-left">
        <PremiumIconTile icon={<Icon />} />
        <span className="min-w-0 flex-1 text-sm font-semibold text-mt-ink">{label}</span>
        <ChevronRight className="h-4 w-4 shrink-0 text-mt-ink-subtle" />
      </button>

      <Dialog open={chooserOpen} onOpenChange={setChooserOpen}>
        <DialogContent data-service-surface="builder" className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Choose a procedure</DialogTitle>
            <DialogDescription>
              This Service contains more than one procedure. Choose the {destination === 'canvas' ? 'Canvas' : 'experience'} you want to open.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            {procedures.map((procedure) => {
              const href = `${base}/procedures/${procedure.id}/canvas`;
              const row = (
                <>
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-ds-10 bg-mt-50 text-mt-accent"><FileText className="h-5 w-5" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-mt-ink">{procedure.name || 'Untitled procedure'}</span>
                    <span className="mt-1 block text-xs text-mt-ink-muted">{procedure.purpose || procedure.description || 'Connected to this Service'}</span>
                  </span>
                  {procedure.is_primary && <span className="text-[10px] font-semibold uppercase tracking-wide text-mt-accent">Primary</span>}
                  <ChevronRight className="h-4 w-4 shrink-0 text-mt-ink-subtle" />
                </>
              );
              return destination === 'canvas' ? (
                <Button key={procedure.id} variant="outline" asChild className="h-auto w-full justify-start rounded-ds-12 px-3 py-3 text-left">
                  <Link to={href} onClick={() => setChooserOpen(false)}>{row}</Link>
                </Button>
              ) : (
                <button key={procedure.id} type="button" onClick={() => choose(procedure)} className={cn('flex w-full items-center gap-3 rounded-ds-12 border border-mt-border bg-white px-3 py-3 text-left shadow-sm transition', 'hover:border-mt-accent/35 hover:shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mt-accent')}>
                  {row}
                </button>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>

      {experienceProcedure && (
        <ProcedureResidentExperienceSheet
          procedureId={experienceProcedure.id}
          serviceAreaId={serviceAreaId}
          serviceAreaSlug={serviceAreaSlug}
          open
          onOpenChange={(open) => !open && setExperienceProcedure(null)}
        />
      )}
    </>
  );
}
