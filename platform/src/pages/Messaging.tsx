import { useState } from 'react';
import SEO from '@/components/SEO';
import {
  GradientHero,
  HeroBadge,
  HERO_LIGHT_PRIMARY,
  HERO_LIGHT_SECONDARY,
  type HeroBadgeTone,
} from '@/components/ui/gradient-hero';
import { InlineAgentAction } from '@/components/strategy/InlineAgentAction';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  MessageSquare,
  Target,
  Lightbulb,
  Edit,
  Copy,
  Wand2,
  History,
} from '@/components/icons/ds';
import { Lock } from 'lucide-react';
import { useAuth } from '@clerk/clerk-react';
import { useCurrentProduct } from '@/hooks/useCurrentProduct';
import { ArtefactAgentSection } from '@/components/gtm-hq/ArtefactAgentSection';
import {
  useMessagingHouse,
  type MessagingHouseData,
} from '@/hooks/useMessagingHouse';
import {
  MessagingHouseForm,
  type MessagingHouseFormData,
} from '@/components/messaging/MessagingHouseForm';
import { toast } from 'sonner';

export default function Messaging() {
  const { userId } = useAuth();
  const { productId, loading: loadingProduct } = useCurrentProduct();
  const {
    canvas,
    versions,
    isLocked,
    lockedBy,
    loading: loadingCanvas,
    saving,
    saveCanvas,
    createSnapshot,
    activateVersion,
    generateNarratives,
  } = useMessagingHouse(productId);

  const [editing, setEditing] = useState(false);
  const [snapshotting, setSnapshotting] = useState(false);
  const [snapshotName, setSnapshotName] = useState('');
  const [generatingNarratives, setGeneratingNarratives] = useState(false);

  const isLoading = loadingProduct || loadingCanvas;

  const handleCopy = async (text: string, label: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copied`);
    } catch {
      toast.error('Failed to copy');
    }
  };

  const handleSave = async (formData: MessagingHouseFormData) => {
    const merged: Partial<MessagingHouseData> = {
      ...(canvas ?? {}),
      ...formData,
    };
    const ok = await saveCanvas(merged);
    if (ok) setEditing(false);
  };

  const handleSnapshot = async () => {
    if (!snapshotName.trim()) return;
    const ok = await createSnapshot(snapshotName.trim());
    if (ok) {
      setSnapshotting(false);
      setSnapshotName('');
    }
  };

  const handleGenerateNarratives = async () => {
    setGeneratingNarratives(true);
    try {
      await generateNarratives();
    } finally {
      setGeneratingNarratives(false);
    }
  };

  const messagingActions = (
    <>
      <button
        type="button"
        onClick={() => setEditing(true)}
        disabled={!productId || isLocked}
        className={HERO_LIGHT_PRIMARY}
      >
        <Edit className="h-3.5 w-3.5" />
        Edit Framework
      </button>
      <button
        type="button"
        onClick={handleGenerateNarratives}
        disabled={!productId || !canvas || generatingNarratives}
        className={HERO_LIGHT_SECONDARY}
      >
        <Wand2 className="h-3.5 w-3.5" />
        {generatingNarratives ? 'Vee is refining…' : 'Ask Vee to refine propositions'}
      </button>
      <button
        type="button"
        onClick={() => setSnapshotting(true)}
        disabled={!productId}
        className={HERO_LIGHT_SECONDARY}
      >
        <History className="h-3.5 w-3.5" />
        New Framework
      </button>
    </>
  );

  return (
    <div className="space-y-6">
      <SEO title="Messaging House" description="Consistent messaging across all touchpoints." />

      {(() => {
        const propositionsFilled = canvas
          ? [canvas.propositions.short, canvas.propositions.medium, canvas.propositions.long].filter(Boolean).length
          : 0;
        const sections: number[] = canvas
          ? [
              propositionsFilled > 0 ? 1 : 0,
              canvas.value_pillars.length > 0 ? 1 : 0,
              canvas.competitive_positioning.length > 0 ? 1 : 0,
              canvas.channel_adaptations.length > 0 ? 1 : 0,
            ]
          : [];
        const filled = sections.reduce((a, b) => a + b, 0);
        const completeness = canvas ? Math.round((filled / 4) * 100) : 0;
        const status: HeroBadgeTone = !canvas
          ? 'missing'
          : completeness < 50
            ? 'stale'
            : completeness < 80
              ? 'needs_review'
              : 'healthy';
        const statusLabel = !canvas
          ? 'Not started'
          : completeness < 50
            ? 'Needs work'
            : completeness < 80
              ? 'Needs review'
              : 'Healthy';
        return (
          <GradientHero
            variant="light"
            eyebrow="GTM HQ · Messaging"
            title="Messaging House"
            description="One framework for every channel — propositions, value pillars and competitive positioning your agents repeat with discipline."
            ariaLabel="Messaging health"
            badges={
              <>
                <HeroBadge tone={status}>{statusLabel}</HeroBadge>
                {isLocked && lockedBy && (
                  <HeroBadge icon={Lock}>Locked by {lockedBy}</HeroBadge>
                )}
              </>
            }
            actions={messagingActions}
            metrics={[
              { label: 'Completeness', value: `${completeness}%` },
              { label: 'Active version', value: canvas ? `v${canvas.meta.version}` : '—' },
              { label: 'Value pillars', value: (canvas?.value_pillars.length ?? 0).toString() },
            ]}
          />
        );
      })()}

      <InlineAgentAction
        libraryAgentId="exe_012"
        label="Compile fresh messaging from your GTM signals"
        description="Run the GTM Strategy Compiler to refresh propositions, value pillars and competitive positioning from Notion + Productboard."
      />

      {isLoading ? (
        <Card className="bg-card/50 border-border/50">
          <CardContent className="p-12 text-center text-muted-foreground">Loading…</CardContent>
        </Card>
      ) : !canvas ? (
        <Card className="bg-card/50 border-border/50">
          <CardContent className="p-12 text-center space-y-3">
            <MessageSquare className="w-8 h-8 text-muted-foreground mx-auto" />
            <p className="text-sm text-muted-foreground">
              No messaging house yet. Click "Edit Framework" to start.
            </p>
          </CardContent>
        </Card>
      ) : (
        <CanvasView canvas={canvas} onCopy={handleCopy} />
      )}

      {versions.length > 1 && (
        <VersionsList
          versions={versions}
          activeId={canvas?.id ?? null}
          onActivate={activateVersion}
        />
      )}

      <Dialog open={editing} onOpenChange={(open) => !open && setEditing(false)}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Messaging House</DialogTitle>
          </DialogHeader>
          <MessagingHouseForm
            initial={canvas}
            saving={saving}
            onSave={handleSave}
            onCancel={() => setEditing(false)}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={snapshotting} onOpenChange={(open) => !open && setSnapshotting(false)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>New Framework Snapshot</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Create a new versioned snapshot of the current messaging house.
            </p>
            <input
              autoFocus
              type="text"
              className="w-full rounded-ds-8 border border-border bg-background px-3 py-2 text-sm"
              placeholder="Snapshot name (e.g., Q3 launch revision)"
              value={snapshotName}
              onChange={(e) => setSnapshotName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleSnapshot();
                }
              }}
            />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setSnapshotting(false)}>
                Cancel
              </Button>
              <Button onClick={handleSnapshot} disabled={!snapshotName.trim()}>
                Create
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <ArtefactAgentSection objectKey="messaging" />
    </div>
  );
}

interface CanvasViewProps {
  canvas: MessagingHouseData;
  onCopy: (text: string, label: string) => void;
}

function CanvasView({ canvas, onCopy }: CanvasViewProps) {
  const { propositions, value_pillars, competitive_positioning, channel_adaptations } = canvas;

  return (
    <Card className="bg-card/50 backdrop-blur-sm border-border/50">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <MessageSquare className="w-5 h-5 text-primary" />
          Messaging House — version {canvas.meta.version}
        </CardTitle>
        <CardDescription>
          Updated {new Date(canvas.meta.updated_at).toLocaleString()} · Status: {canvas.meta.status}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid lg:grid-cols-3 gap-4">
          <PropositionCard
            title="Short Proposition"
            description="Elevator pitch · 30 seconds"
            text={propositions.short}
            onCopy={() => onCopy(propositions.short, 'Short proposition')}
          />
          <PropositionCard
            title="Medium Proposition"
            description="Sales calls · 2 minutes"
            text={propositions.medium}
            onCopy={() => onCopy(propositions.medium, 'Medium proposition')}
          />
          <PropositionCard
            title="Long Proposition"
            description="Presentations · 5 minutes"
            text={propositions.long}
            onCopy={() => onCopy(propositions.long, 'Long proposition')}
          />
        </div>

        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <Lightbulb className="w-4 h-4 text-primary" />
            <h3 className="font-semibold">Value Pillars</h3>
          </div>
          {value_pillars && value_pillars.length > 0 ? (
            <div className="grid md:grid-cols-3 gap-4">
              {value_pillars.map((pillar) => (
                <Card key={pillar.id} className="bg-primary/10 border-primary/20">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-lg text-primary">{pillar.name || 'Untitled pillar'}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {pillar.summary && (
                      <p className="text-sm text-muted-foreground mb-3">{pillar.summary}</p>
                    )}
                    {pillar.tags?.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {pillar.tags.map((tag, idx) => (
                          <Badge key={idx} variant="secondary" className="text-xs">
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground italic">No value pillars yet.</p>
          )}
        </div>

        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <Target className="w-4 h-4 text-primary" />
            <h3 className="font-semibold">Competitive Positioning</h3>
          </div>
          {competitive_positioning && competitive_positioning.length > 0 ? (
            <div className="grid md:grid-cols-2 gap-4">
              {competitive_positioning.map((comp) => (
                <Card key={comp.id} className="bg-accent/30 border-border/50">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-lg">vs {comp.vs_segment || 'Untitled'}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {comp.lead && <p className="text-sm text-muted-foreground mb-3">{comp.lead}</p>}
                    {comp.bullets?.length > 0 && (
                      <ul className="text-sm space-y-1 list-disc list-inside">
                        {comp.bullets.map((bullet, idx) => (
                          <li key={idx}>{bullet}</li>
                        ))}
                      </ul>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground italic">No competitive positioning yet.</p>
          )}
        </div>

        <div className="space-y-4">
          <h3 className="font-semibold">Channel Adaptations</h3>
          {channel_adaptations && channel_adaptations.length > 0 ? (
            <div className="grid md:grid-cols-4 gap-4">
              {channel_adaptations.map((channel) => (
                <Card key={channel.id} className="bg-accent/30 border-border/50">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm">{channel.channel || 'Channel'}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-xs text-muted-foreground whitespace-pre-line">
                      {channel.copy}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground italic">No channel adaptations yet.</p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

interface PropositionCardProps {
  title: string;
  description: string;
  text: string;
  onCopy: () => void;
}

function PropositionCard({ title, description, text, onCopy }: PropositionCardProps) {
  return (
    <Card className="bg-accent/30 border-border/50">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {text ? (
          <p className="text-sm leading-relaxed whitespace-pre-line">{text}</p>
        ) : (
          <p className="text-xs text-muted-foreground italic">Not set yet.</p>
        )}
        <Button variant="ghost" size="sm" className="mt-3 h-8" onClick={onCopy} disabled={!text}>
          <Copy className="w-3 h-3 mr-1" />
          Copy
        </Button>
      </CardContent>
    </Card>
  );
}

interface VersionsListProps {
  versions: any[];
  activeId: string | null;
  onActivate: (id: string) => Promise<boolean>;
}

function VersionsList({ versions, activeId, onActivate }: VersionsListProps) {
  return (
    <Card className="bg-card/50 border-border/50">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <History className="w-5 h-5 text-primary" />
          Versions ({versions.length})
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {versions.map((v) => (
          <div key={v.id} className="flex items-center justify-between rounded-ds-8 border border-border/50 p-3">
            <div>
              <p className="text-sm font-medium">
                v{v.version} {v.name && <span className="text-muted-foreground">— {v.name}</span>}
              </p>
              <p className="text-xs text-muted-foreground">
                {new Date(v.updated_at).toLocaleString()} · {v.status}
              </p>
            </div>
            {v.id === activeId ? (
              <Badge variant="secondary" className="text-xs">
                Active
              </Badge>
            ) : (
              <Button variant="outline" size="sm" onClick={() => onActivate(v.id)}>
                Activate
              </Button>
            )}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
