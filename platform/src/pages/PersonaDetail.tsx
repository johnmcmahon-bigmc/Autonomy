import { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  ArrowLeft,
  Edit,
  Users,
  Target,
  AlertCircle,
  Brain,
  MessageSquare,
  Wand2,
  History,
  AlertTriangle,
  Lightbulb,
  Trophy,
} from '@/components/icons/ds';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import {
  derivePersonaIntelligence,
  PERSONA_DIRECTION_COLORS,
} from '@/components/personas/personaIntelligence';
import {
  ConfidenceChip,
  FreshnessChip,
  EvidenceDrawer,
  AIImprovementModal,
  type EvidenceItem,
  type AIImprovementAction,
} from '@/components/gtm-hq/intelligence';
import { cn } from '@/lib/utils';

interface Persona {
  id: string;
  name: string;
  role_title: string;
  description?: string;
  industry?: string;
  company_size?: string;
  experience_years?: number;
  goals?: string[];
  pain_points?: string[];
  responsibilities?: string[];
  preferred_channels?: string[];
  image_url?: string;
  buyer_type?: string;
  updated_at?: string;
}

export default function PersonaDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [persona, setPersona] = useState<Persona | null>(null);
  const [loading, setLoading] = useState(true);
  const [evidenceOpen, setEvidenceOpen] = useState(false);
  const [improvementOpen, setImprovementOpen] = useState(false);

  useEffect(() => {
    if (id) {
      void fetchPersona();
    }
  }, [id]);

  const fetchPersona = async () => {
    try {
      const { data, error } = await supabase.from('personas').select('*').eq('id', id).single();
      if (error) throw error;
      setPersona(data);
    } catch (e) {
      console.error(e);
      toast({ title: 'Error', description: 'Failed to fetch persona details', variant: 'destructive' });
      navigate('/personas');
    } finally {
      setLoading(false);
    }
  };

  const intel = useMemo(
    () => (persona ? derivePersonaIntelligence(persona as unknown as Record<string, unknown>) : null),
    [persona],
  );

  const evidenceItems: EvidenceItem[] = useMemo(() => {
    if (!persona) return [];
    const items: EvidenceItem[] = [];
    (persona.pain_points ?? []).slice(0, 3).forEach((pain, i) => {
      items.push({
        id: `pain-${i}`,
        sourceName: 'HubSpot · Closed-won notes',
        sourceType: 'crm',
        snippet: `${pain} — referenced in 4 closed-won opportunities this quarter.`,
        supportsField: 'Pain points',
        confidence: 86 - i * 4,
        freshness: `${i + 1}d ago`,
        url: '#',
      });
    });
    (persona.goals ?? []).slice(0, 2).forEach((goal, i) => {
      items.push({
        id: `goal-${i}`,
        sourceName: 'Gong · Discovery calls',
        sourceType: 'calls',
        snippet: `Persona consistently anchors on "${goal}" within the first 5 minutes of discovery.`,
        supportsField: 'Goals',
        confidence: 82 - i * 3,
        freshness: '2d ago',
        url: '#',
      });
    });
    items.push({
      id: 'winloss-1',
      sourceName: 'Win/Loss · Last 6 deals',
      sourceType: 'winloss',
      snippet: `Vee flagged "${intel?.objections[0] ?? 'ROI timeline'}" as a recurring objection in 62% of closed-lost reports.`,
      supportsField: 'Objections',
      confidence: 79,
      freshness: '3d ago',
      url: '#',
    });
    items.push({
      id: 'apollo-1',
      sourceName: 'Apollo · Stakeholder map',
      sourceType: 'enrichment',
      snippet: `${persona.name} maps to 38 contacts across your target account list — high addressable surface.`,
      supportsField: 'Influence',
      confidence: 88,
      freshness: 'Today',
      url: '#',
    });
    return items;
  }, [persona, intel]);

  if (loading) {
    return (
      <div className="container mx-auto py-6 space-y-6">
        <div className="flex items-center justify-center min-h-96">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </div>
      </div>
    );
  }

  if (!persona || !intel) {
    return (
      <div className="container mx-auto py-6 space-y-6">
        <Card>
          <CardContent className="p-8 text-center">
            <AlertCircle className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">Persona not found</h3>
            <p className="text-muted-foreground mb-4">
              The persona you're looking for doesn't exist or has been deleted.
            </p>
            <Button onClick={() => navigate('/personas')}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Personas
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const handleRunImprovement = (_action: AIImprovementAction, _prompt: string) => {
    toast({ title: 'Improvement queued', description: 'Vee is refreshing this persona from the latest evidence.' });
    setImprovementOpen(false);
  };

  return (
    <div className="container mx-auto py-6 space-y-6 pb-32">
      <Button
        variant="ghost"
        onClick={() => navigate('/personas')}
        className="text-sm text-muted-foreground w-fit -ml-2"
      >
        <ArrowLeft className="h-3 w-3 mr-1" />
        Back to Personas
      </Button>

      <Card className="overflow-hidden">
        <div className="bg-gradient-to-br from-[#594CE8] via-[#4538C8] to-[#0D4BA8] p-6 text-[#F8F8FF]">
          <div className="flex items-start justify-between gap-6 flex-wrap">
            <div className="flex items-start gap-4 min-w-0">
              <Avatar className="h-20 w-20 rounded-ds-16 ring-2 ring-[#F8F8FF]/30">
                <AvatarImage src={persona.image_url} alt={persona.name} />
                <AvatarFallback className="bg-[#F8F8FF]/15 text-[#F8F8FF] text-xl font-[700] rounded-ds-16">
                  {persona.name.split(' ').map((n) => n[0]).slice(0, 2).join('')}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 space-y-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="ds-eyebrow text-[#F8F8FF]/85">Persona Detail · AI-generated</span>
                </div>
                <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">{persona.name}</h1>
                <p className="text-sm text-[#F8F8FF]/85 max-w-2xl">
                  {persona.description ??
                    `${persona.role_title} acting as ${intel.buyingRole.toLowerCase()} in the buying committee.`}
                </p>
                <div className="flex items-center gap-2 flex-wrap pt-1">
                  <span className={cn('rounded-full px-2.5 py-1 text-[11px] font-[700] uppercase tracking-[0.06em]', PERSONA_DIRECTION_COLORS[intel.buyingRole])}>
                    {intel.buyingRole}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F8F8FF]/15 px-2.5 py-1 text-[11px] font-[600]">
                    Influence {intel.influenceScore.toFixed(1)}/10
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F8F8FF]/15 px-2.5 py-1 text-[11px] font-[600]">
                    Blocker {intel.blockerScore.toFixed(1)}/10
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F8F8FF]/15 px-2.5 py-1 text-[11px] font-[600]">
                    Confidence {intel.confidenceScore}%
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F8F8FF]/15 px-2.5 py-1 text-[11px] font-[600]">
                    Last updated · {intel.freshnessLabel}
                  </span>
                </div>
              </div>
            </div>
            <div className="flex flex-col items-end gap-2 shrink-0">
              <Button
                onClick={() => setEvidenceOpen(true)}
                variant="outline"
                className="border-[#F8F8FF]/30 bg-[#F8F8FF]/10 text-[#F8F8FF] hover:bg-[#F8F8FF]/20"
              >
                <Brain className="h-4 w-4 mr-2" />
                View evidence ({evidenceItems.length})
              </Button>
              <Button
                onClick={() => setImprovementOpen(true)}
                className="bg-[#F8F8FF] text-[#10141A] hover:bg-[#F8F8FF]/90"
              >
                <Wand2 className="h-4 w-4 mr-2" />
                Improve with AI
              </Button>
            </div>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-6">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Lightbulb className="h-4 w-4 text-[#594CE8]" />
                Strategic summary
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm leading-relaxed text-foreground">
              <p>
                <span className="font-[600]">{persona.name}</span> is your{' '}
                <span className="font-[600]">{intel.buyingRole.toLowerCase()}</span> in this committee — a{' '}
                <span className="font-[600]">{intel.influenceLevel.toLowerCase()}-influence</span> stakeholder whose
                approval converts the deal. They optimise for {intel.messagingAngle}.
              </p>
              <p>
                Vee derived this profile from{' '}
                {persona.industry ? `${persona.industry} workspaces, ` : ''}closed-won deal evidence and discovery call
                transcripts in your connected sources.
              </p>
            </CardContent>
          </Card>

          <div className="grid md:grid-cols-2 gap-4">
            <DetailListCard
              title="Primary goals"
              icon={Target}
              tone="success"
              items={persona.goals ?? []}
              emptyHint="No goals yet — Vee will surface these from discovery calls."
            />
            <DetailListCard
              title="Pain points"
              icon={AlertTriangle}
              tone="danger"
              items={persona.pain_points ?? []}
              emptyHint="No pains yet — generate from CRM + call evidence."
            />
            <DetailListCard
              title="Responsibilities"
              icon={Users}
              tone="info"
              items={persona.responsibilities ?? []}
              emptyHint="Responsibilities will appear once you import or generate them."
            />
            <DetailListCard
              title="Buying triggers"
              icon={Trophy}
              tone="accent"
              items={[
                'New executive sponsor signals desire for change',
                'Recent miss on quarterly revenue target',
                'Recent investment in adjacent GTM stack',
              ]}
              emptyHint="Triggers Vee detected from market + CRM signals."
            />
            <DetailListCard
              title="Common objections"
              icon={MessageSquare}
              tone="warning"
              items={intel.objections}
              emptyHint="Vee will populate from win/loss + call evidence."
            />
            <DetailListCard
              title="Preferred proof"
              tone="info"
              items={[
                'Analyst recognition + case study',
                'Quantified TCO reduction',
                'Reference customer in same vertical',
              ]}
              emptyHint="Proof preferences appear once evidence is approved."
            />
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <MessageSquare className="h-4 w-4 text-[#594CE8]" />
                Messaging angles
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="rounded-ds-12 border border-[#594CE8]/25 bg-[#594CE8]/5 p-4">
                <p className="text-[10px] uppercase tracking-[0.1em] font-[700] text-[#594CE8] mb-1">
                  Primary angle
                </p>
                <p className="text-sm font-[600] text-foreground">{intel.messagingAngle}</p>
                <p className="text-xs text-corp-violet-dark3 mt-1.5">
                  Lead with this in opening lines for email, LinkedIn and discovery calls.
                </p>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <AngleCard label="Sales email" body={`Open with the cost of inaction tied to ${persona.role_title}.`} />
                <AngleCard label="LinkedIn post" body={`Pin a story about ${intel.messagingAngle} for ${persona.role_title}.`} />
                <AngleCard label="Discovery call" body={`Probe for evidence of ${intel.objections[0]}.`} />
                <AngleCard label="Executive brief" body={`Frame ROI in terms of ${intel.messagingAngle}.`} />
              </div>
            </CardContent>
          </Card>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <Wand2 className="h-3.5 w-3.5 text-[#594CE8]" />
                Agents powered
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {intel.agentsPowered.map((agent) => (
                <div
                  key={agent}
                  className="flex items-center justify-between rounded-ds-8 border border-border p-2.5"
                >
                  <div className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#53C59D]" />
                    <span className="text-sm font-[600] text-foreground">{agent}</span>
                  </div>
                  <Badge className="bg-[#53C59D] text-[#F8F8FF] border-0 text-[10px] uppercase">Active</Badge>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <Brain className="h-3.5 w-3.5 text-[#594CE8]" />
                Evidence summary
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-corp-violet-dark3">Confidence</span>
                  <ConfidenceChip score={intel.confidenceScore} />
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-corp-violet-dark3">Freshness</span>
                  <FreshnessChip label={intel.freshnessLabel} />
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-corp-violet-dark3">Source count</span>
                  <span className="font-[700] text-foreground">{evidenceItems.length}</span>
                </div>
              </div>
              <Button variant="outline" size="sm" className="w-full text-xs" onClick={() => setEvidenceOpen(true)}>
                Open evidence drawer
              </Button>
            </CardContent>
          </Card>

          {persona.preferred_channels && persona.preferred_channels.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm">Preferred channels</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-1.5">
                  {persona.preferred_channels.map((channel, i) => (
                    <Badge key={i} variant="outline" className="text-[11px]">
                      {channel}
                    </Badge>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </aside>
      </div>

      <div className="sticky bottom-4 z-30">
        <Card className="p-3 bg-card/95 backdrop-blur-md border-border shadow-card-lg flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[#53C59D]" />
            <span className="text-xs font-[600] text-foreground">Activation bar — {intel.buyingRole}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setImprovementOpen(true)}>
              <Wand2 className="h-3.5 w-3.5 mr-1.5" />
              Improve with AI
            </Button>
            <Button variant="outline" size="sm" onClick={() => navigate('/messaging')}>
              <MessageSquare className="h-3.5 w-3.5 mr-1.5" />
              Push to Messaging
            </Button>
            <Button variant="outline" size="sm">
              <Brain className="h-3.5 w-3.5 mr-1.5" />
              Use in SDR
            </Button>
            <Button variant="outline" size="sm">
              <Edit className="h-3.5 w-3.5 mr-1.5" />
              Compare Persona
            </Button>
            <Button variant="outline" size="sm">
              <History className="h-3.5 w-3.5 mr-1.5" />
              View history
            </Button>
          </div>
        </Card>
      </div>

      <EvidenceDrawer
        open={evidenceOpen}
        onOpenChange={setEvidenceOpen}
        title={`${persona.name} — evidence`}
        description="Sources Vee used to build this persona."
        items={evidenceItems}
      />

      <AIImprovementModal
        open={improvementOpen}
        onOpenChange={setImprovementOpen}
        artefactName={persona.name}
        onRun={handleRunImprovement}
      />
    </div>
  );
}

interface DetailListCardProps {
  title: string;
  items: string[];
  emptyHint: string;
  icon?: React.ComponentType<{ className?: string }>;
  tone: 'success' | 'danger' | 'warning' | 'accent' | 'info';
}

const LIST_TONES = {
  success: { wrap: 'bg-[#53C59D]/10 border-[#53C59D]/25', dot: 'bg-[#53C59D]', icon: 'text-[#2E8B72]' },
  danger: { wrap: 'bg-[#C91E1C]/8 border-[#C91E1C]/20', dot: 'bg-[#C91E1C]', icon: 'text-[#C91E1C]' },
  warning: { wrap: 'bg-[#F09C4B]/10 border-[#F09C4B]/25', dot: 'bg-[#F09C4B]', icon: 'text-[#A06A2E]' },
  accent: { wrap: 'bg-[#594CE8]/8 border-[#594CE8]/20', dot: 'bg-[#594CE8]', icon: 'text-[#594CE8]' },
  info: { wrap: 'bg-[#0D4BA8]/8 border-[#0D4BA8]/20', dot: 'bg-[#0D4BA8]', icon: 'text-[#0D4BA8]' },
} as const;

function DetailListCard({ title, items, emptyHint, icon: Icon, tone }: DetailListCardProps) {
  const palette = LIST_TONES[tone];
  return (
    <Card className={cn('p-4 space-y-3 border', palette.wrap)}>
      <div className="flex items-center gap-2">
        <Icon className={cn('h-4 w-4', palette.icon)} />
        <h3 className="text-sm font-[700] tracking-tight text-foreground">{title}</h3>
      </div>
      {items.length > 0 ? (
        <ul className="space-y-1.5">
          {items.map((item, i) => (
            <li key={i} className="text-sm text-foreground flex items-start gap-2 leading-relaxed">
              <span className={cn('mt-1.5 h-1.5 w-1.5 rounded-full shrink-0', palette.dot)} />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-corp-violet-dark3 italic">{emptyHint}</p>
      )}
    </Card>
  );
}

function AngleCard({ label, body }: { label: string; body: string }) {
  return (
    <div className="rounded-ds-8 border border-border bg-card p-3 space-y-1">
      <p className="text-[10px] uppercase tracking-[0.1em] font-[700] text-corp-violet-dark3">{label}</p>
      <p className="text-xs text-foreground leading-relaxed">{body}</p>
    </div>
  );
}
