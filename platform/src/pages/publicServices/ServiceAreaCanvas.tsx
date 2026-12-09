import { useParams, Link } from 'react-router-dom';
import { Workflow } from 'lucide-react';
import { ArrowRight, Plus } from '@/components/icons/ds';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { getServiceArea } from '@/data/serviceAreaRegistry';
import { PUBLIC_SECTOR_TEMPLATES } from '@/data/publicSectorTemplates';
import { ProcedureRegistryPanel } from './ProcedureRegistryPanel';

export default function ServiceAreaCanvas() {
  const { areaId } = useParams<{ areaId: string }>();
  const area = getServiceArea(areaId);
  if (!area) return null;

  const routines = PUBLIC_SECTOR_TEMPLATES.filter((t) => t.domain === area.domain);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Flow store</h1>
        <p className="text-muted-foreground mt-1 max-w-2xl">
          Prebuilt procedure templates for {area.name}. Start from one of these governed flows —
          it's added to your procedures where you can open and edit its own canvas. To open an
          existing procedure, use <span className="font-medium text-foreground">Open canvas</span> on the Procedures page.
        </p>
      </div>

      <section>
        <h2 className="text-lg font-semibold text-foreground mb-3">Procedures</h2>

      {routines.length === 0 ? (
        <Card className="p-10 bg-white/70 backdrop-blur-sm border-dashed border-border/70 text-center">
          <Workflow className="h-8 w-8 mx-auto text-muted-foreground/50" />
          <p className="text-sm font-medium text-foreground mt-3">No procedures yet for {area.name}</p>
          <p className="text-xs text-muted-foreground mt-1 max-w-md mx-auto">
            Housing has the fully built demo procedures. Other service areas get their procedure library in a
            later phase — the procedure registry, connectors and policies are already configured.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {routines.map((t) => (
            <Link key={t.id} to={`/public-services/${area.id}/canvas/${t.id}`}>
              <Card className="p-5 h-full flex flex-col bg-white/70 backdrop-blur-sm border-border/60 hover:shadow-card transition-all">
                <Badge variant="outline" className="self-start capitalize border-mt-accent/25 text-mt-accent bg-mt-accent/5 mb-3">
                  {t.domain}
                </Badge>
                <h3 className="text-base font-semibold text-foreground">{t.title}</h3>
                <p className="text-sm text-muted-foreground mt-2 leading-relaxed flex-1">{t.summary}</p>
                <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-mt-accent">
                  Open procedure <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </Card>
            </Link>
          ))}

          <Card className="p-5 h-full flex flex-col items-center justify-center bg-white/40 backdrop-blur-sm border-dashed border-border/70 text-center">
            <span className="w-10 h-10 rounded-full bg-muted/60 flex items-center justify-center">
              <Plus className="h-5 w-5 text-muted-foreground" />
            </span>
            <p className="text-sm font-medium text-foreground mt-3">New procedure</p>
            <p className="text-xs text-muted-foreground mt-1">Start a blank procedure from the conversation front door.</p>

          </Card>
        </div>
      )}
      </section>

      {/* Procedure registry (PRD 4) — metadata view of the same procedures */}
      <section>
        <h2 className="text-lg font-semibold text-foreground mb-3">Procedure registry</h2>
        <p className="text-sm text-muted-foreground mb-3 max-w-2xl">
          A searchable, versioned view of the procedures above — edit metadata without opening the DAG.
        </p>
        <ProcedureRegistryPanel domain={area.domain} accent={area.accent} />
      </section>
    </div>
  );
}
