import { useNavigate, useParams } from 'react-router-dom';
import { PUBLIC_SECTOR_TEMPLATES } from '@/data/publicSectorTemplates';
import { StarCanvasBuilder } from '@/components/stars/canvas/StarCanvasBuilder';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';

export default function PublicSectorRoutine() {
  const { templateId } = useParams<{ templateId: string }>();
  const navigate = useNavigate();
  const template = PUBLIC_SECTOR_TEMPLATES.find((t) => t.id === templateId);

  if (!template) {
    return (
      <div className="p-8">
        <p className="text-sm text-muted-foreground">Template not found.</p>
        <Button variant="ghost" size="sm" onClick={() => navigate('/public-sector')} className="mt-2">
          <ArrowLeft className="h-3.5 w-3.5 mr-1.5" /> Back
        </Button>
      </div>
    );
  }

  return (
    <div className="h-[calc(100vh-2rem)]">
      <StarCanvasBuilder
        star={template.star}
        onBack={() => navigate('/public-sector')}
        embedded
        // Persist edits — StarCanvasBuilder writes to localStorage keyed by
        // star.id inside its own save path; the template ids are stable so
        // reopening the routine rehydrates the saved graph.
        onSave={async () => { /* localStorage persistence handled by builder */ }}
      />
    </div>
  );
}
