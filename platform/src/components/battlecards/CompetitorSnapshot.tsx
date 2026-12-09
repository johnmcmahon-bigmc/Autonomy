import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { AlertTriangle, Trophy, Wand2, MessageSquare, Brain, ExternalLink } from '@/components/icons/ds';
import { ConfidenceChip, FreshnessChip } from '@/components/gtm-hq/intelligence/ConfidenceChip';
import { cn } from '@/lib/utils';

export interface CompetitorSnapshotData {
  id: string;
  name: string;
  tier: string;
  threatScore: number;
  description: string;
  website?: string;
  strengths: string[];
  weaknesses: string[];
  howToWin: string[];
  freshness?: string;
  confidence?: number;
}

export interface CompetitorSnapshotProps {
  competitor: CompetitorSnapshotData;
  onViewRebuttals?: () => void;
  onViewSignals?: () => void;
  onCreateEmail?: () => void;
  onSalesAlert?: () => void;
  className?: string;
}

function threatTone(score: number) {
  if (score >= 70) return { label: 'High threat', bg: 'bg-[#C91E1C] text-[#F8F8FF]' };
  if (score >= 45) return { label: 'Medium threat', bg: 'bg-[#F09C4B] text-[#F8F8FF]' };
  return { label: 'Low threat', bg: 'bg-[#53C59D] text-[#F8F8FF]' };
}

export function CompetitorSnapshot({
  competitor,
  onViewRebuttals,
  onViewSignals,
  onCreateEmail,
  onSalesAlert,
  className,
}: CompetitorSnapshotProps) {
  const threat = threatTone(competitor.threatScore);
  return (
    <Card className={cn('p-5 space-y-5', className)}>
      <header className="space-y-3">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="flex items-start gap-3 min-w-0">
            <div className="h-12 w-12 rounded-ds-12 bg-gradient-to-br from-[#594CE8] to-[#0D4BA8] flex items-center justify-center text-[#F8F8FF] text-base font-[800]">
              {competitor.name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-lg font-[700] tracking-tight text-foreground truncate">{competitor.name}</h3>
                <Badge className="bg-[#0D4BA8] text-[#F8F8FF] border-0 text-[10px] uppercase tracking-[0.06em]">
                  {competitor.tier}
                </Badge>
                <span className={cn('rounded-full px-2.5 py-0.5 text-[10px] font-[700] uppercase tracking-[0.06em]', threat.bg)}>
                  {threat.label}
                </span>
              </div>
              <p className="text-[11px] text-corp-violet-dark3 mt-1">
                Threat score · <span className="font-[700] text-foreground">{competitor.threatScore}/100</span>
              </p>
              {competitor.website && (
                <a
                  href={competitor.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] text-[#594CE8] hover:underline mt-1"
                >
                  {competitor.website.replace(/^https?:\/\//, '')}
                  <ExternalLink className="h-2.5 w-2.5" />
                </a>
              )}
            </div>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            {typeof competitor.confidence === 'number' && <ConfidenceChip score={competitor.confidence} />}
            {competitor.freshness && <FreshnessChip label={competitor.freshness} />}
          </div>
        </div>
        <p className="text-sm text-foreground leading-relaxed">{competitor.description}</p>
      </header>

      <div className="grid sm:grid-cols-3 gap-3">
        <Section
          title="Strengths"
          icon={Trophy}
          tone="success"
          items={competitor.strengths}
        />
        <Section
          title="Weaknesses"
          icon={AlertTriangle}
          tone="danger"
          items={competitor.weaknesses}
        />
        <Section
          title="How to win"
          icon={Brain}
          tone="accent"
          items={competitor.howToWin}
        />
      </div>

      <footer className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-border">
        <Button variant="outline" size="sm" onClick={onViewSignals}>
          <Brain className="h-3.5 w-3.5 mr-1.5" />
          View source signals
        </Button>
        <Button variant="outline" size="sm" onClick={onViewRebuttals}>
          <MessageSquare className="h-3.5 w-3.5 mr-1.5" />
          View rebuttals
        </Button>
        <Button variant="outline" size="sm" onClick={onCreateEmail}>
          <Wand2 className="h-3.5 w-3.5 mr-1.5" />
          Displacement email
        </Button>
        <Button size="sm" onClick={onSalesAlert}>
          <AlertTriangle className="h-3.5 w-3.5 mr-1.5" />
          Push sales alert
        </Button>
      </footer>
    </Card>
  );
}

interface SectionProps {
  title: string;
  items: string[];
  icon: React.ComponentType<{ className?: string }>;
  tone: 'success' | 'danger' | 'accent';
}

const SECTION_TONES = {
  success: { bg: 'bg-[#53C59D]/10 border-[#53C59D]/25', icon: 'text-[#2E8B72]', dot: 'bg-[#53C59D]' },
  danger: { bg: 'bg-[#C91E1C]/8 border-[#C91E1C]/20', icon: 'text-[#C91E1C]', dot: 'bg-[#C91E1C]' },
  accent: { bg: 'bg-[#594CE8]/8 border-[#594CE8]/25', icon: 'text-[#594CE8]', dot: 'bg-[#594CE8]' },
} as const;

function Section({ title, items, icon: Icon, tone }: SectionProps) {
  const palette = SECTION_TONES[tone];
  return (
    <div className={cn('rounded-ds-12 border p-3 space-y-2', palette.bg)}>
      <div className="flex items-center gap-1.5">
        <Icon className={cn('h-3.5 w-3.5', palette.icon)} />
        <h4 className="text-[10px] uppercase tracking-[0.1em] font-[700] text-foreground">{title}</h4>
      </div>
      <ul className="space-y-1.5">
        {items.map((item, i) => (
          <li key={i} className="flex items-start gap-1.5 text-xs text-foreground leading-relaxed">
            <span className={cn('mt-1.5 h-1 w-1 rounded-full shrink-0', palette.dot)} />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
