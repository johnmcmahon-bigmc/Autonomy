import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from '@/components/icons/ds';
import { PUBLIC_SECTOR_TEMPLATES } from '@/data/publicSectorTemplates';
import { getServiceArea } from '@/data/serviceAreaRegistry';
import { StarCanvasBuilder } from '@/components/stars/canvas/StarCanvasBuilder';

/**
 * Full-bleed routine canvas inside the Public Services workspace. Per PRD 0's
 * UX principles, the global sidebar is not rendered here — only a slim
 * Back-to-service-area bar and the canvas's own local toolbar / node palette.
 */
export default function ServiceAreaCanvasRoutine() {
  const { areaId, templateId } = useParams<{ areaId: string; templateId: string }>();
  const navigate = useNavigate();
  const area = getServiceArea(areaId);
  const template = PUBLIC_SECTOR_TEMPLATES.find((t) => t.id === templateId);

  const backTo = `/public-services/${areaId}/canvas`;

  if (!template || !area) {
    return (
      <div className="p-8">
        <p className="text-sm text-muted-foreground">Routine not found.</p>
        <button onClick={() => navigate(backTo)} className="mt-2 text-sm text-mt-accent hover:underline inline-flex items-center gap-1.5">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to canvas
        </button>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col">
      {/* Slim context bar — Back returns to the service area's routine library */}
      <div className="shrink-0 h-12 flex items-center gap-3 px-4 border-b border-mt-accent/15 bg-white/80 backdrop-blur-xl">
        <button
          onClick={() => navigate(backTo)}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> Back
        </button>
        <span className="h-5 w-px bg-border" />
        <div className="flex items-center gap-2 min-w-0">
          <area.icon className="h-4 w-4 shrink-0" style={{ color: area.accent }} />
          <span className="text-sm text-muted-foreground truncate">{area.name}</span>
          <span className="text-muted-foreground/40">/</span>
          <span className="text-sm font-semibold text-foreground truncate">{template.title}</span>
        </div>
      </div>

      <div className="flex-1 overflow-hidden">
        <StarCanvasBuilder
          star={template.star}
          onBack={() => navigate(backTo)}
          embedded
          // Persist edits to this routine. StarCanvasBuilder writes the full
          // node/edge graph to localStorage (keyed by star.id) inside its own
          // handleSave; providing an onSave here is what causes that save
          // path to run. The template ids are stable so reopening the routine
          // rehydrates from localStorage.
          onSave={async () => { /* localStorage persistence handled by builder */ }}
        />
      </div>
    </div>
  );
}
