import { useNavigate, useParams, Link } from 'react-router-dom';
import { ArrowLeft } from '@/components/icons/ds';
import { PUBLIC_SECTOR_TEMPLATES } from '@/data/publicSectorTemplates';
import { StarCanvasBuilder } from '@/components/stars/canvas/StarCanvasBuilder';

/**
 * Cross-sector (or standalone) routine canvas. Used when a template does not
 * belong to a single service area — e.g. FOI triage, general enquiry, human
 * escalation, or when we want to link directly to a routine (e.g. from the
 * Front Door vision page) without going through the service-area shell.
 */
export default function CrossSectorRoutine() {
  const { templateId } = useParams<{ templateId: string }>();
  const navigate = useNavigate();
  const template = PUBLIC_SECTOR_TEMPLATES.find((t) => t.id === templateId);

  if (!template) {
    return (
      <div className="p-8">
        <p className="text-sm text-muted-foreground">Routine not found.</p>
        <Link to="/public-services" className="mt-2 text-sm text-mt-accent hover:underline inline-flex items-center gap-1.5">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Public Services
        </Link>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col">
      <div className="shrink-0 h-12 flex items-center gap-3 px-4 border-b border-mt-accent/15 bg-white/80 backdrop-blur-xl">
        <button
          onClick={() => navigate('/public-services')}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> Back
        </button>
        <span className="h-5 w-px bg-border" />
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-sm text-muted-foreground truncate capitalize">
            {template.domain.replace('_', ' ')}
          </span>
          <span className="text-muted-foreground/40">/</span>
          <span className="text-sm font-semibold text-foreground truncate">{template.title}</span>
        </div>
      </div>
      <div className="flex-1 overflow-hidden">
        <StarCanvasBuilder star={template.star} onBack={() => navigate('/public-services')} embedded />
      </div>
    </div>
  );
}
