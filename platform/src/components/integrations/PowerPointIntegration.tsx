import { FileText, Layout, Palette } from 'lucide-react';
import { IntegrationPageHeader, IntegrationCapabilitiesCard } from './shared';

export function PowerPointIntegration() {
  const capabilities = [
    {
      icon: <Layout className="h-4 w-4" />,
      title: 'Branded deck generation',
      description: 'Create polished slide decks from your org\'s master templates — battlecards, QBRs, launch packs, and board updates.',
    },
    {
      icon: <Palette className="h-4 w-4" />,
      title: 'Corporate template library',
      description: 'Upload and manage branded slide masters so every output matches your visual identity automatically.',
    },
    {
      icon: <Palette className="h-4 w-4" />,
      title: 'AI-powered content injection',
      description: 'Agents populate slides with live data — competitive intel, pipeline metrics, product updates — structured for your audience.',
    },
    {
      icon: <FileText className="h-4 w-4" />,
      title: 'Multi-format export',
      description: 'Output as .pptx for editing or convert to PDF for distribution. Filename patterns support date and week variables.',
    },
  ];

  return (
    <div className="space-y-6">
      <IntegrationPageHeader
        logo={
          <img
            src="/lovable-uploads/powerpoint-icon.svg"
            alt="PowerPoint"
            className="h-8 w-8 object-contain"
          />
        }
        name="PowerPoint"
        description="Create branded decks using your org's master templates — battlecards, QBRs, launch packs, and more."
        isConnected={true}
      />

      {/* Built-in badge */}
      <div className="flex items-center gap-2 px-3 py-2 rounded-ds-8 bg-accent/40 border border-border/50 w-fit">
        <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />
        <span className="text-xs font-medium text-muted-foreground">Built-in — always available, no setup required</span>
      </div>

      <IntegrationCapabilitiesCard capabilities={capabilities} />
    </div>
  );
}
