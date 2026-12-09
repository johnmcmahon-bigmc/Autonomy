import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  ArrowRight,
  BarChart3,
  Check,
  ChevronDown,
  Clock,
  FileText,
  Globe,
  Info,
  Link as LinkIcon,
  Plus,
  Trash2,
  Upload,
} from '@/components/icons/ds';
import SEO from '@/components/SEO';
import { FitEngineShell } from '@/components/icp-fit-engine/FitEngineShell';
import { useCRMSourceState } from '@/components/icp-fit-engine/CRMSourceCard';
import { getIntegrationIcon } from '@/lib/integrationIcons';
import { cn } from '@/lib/utils';

interface UploadedDoc {
  name: string;
  size: number;
  type: string;
}

const INITIAL_DOCS: UploadedDoc[] = [
  { name: 'sales_deck_q1.pptx', size: 2_400_000, type: 'pptx' },
  { name: 'product_one_pager.pdf', size: 800_000, type: 'pdf' },
  { name: 'win_loss_notes.docx', size: 320_000, type: 'docx' },
];

const CRM_LABEL: Record<'hubspot' | 'pipedrive' | 'salesforce', { label: string; iconName: string }> = {
  hubspot: { label: 'HubSpot', iconName: 'HubSpot' },
  pipedrive: { label: 'Pipedrive', iconName: 'Pipedrive' },
  salesforce: { label: 'Salesforce', iconName: 'Salesforce' },
};

// Confidence model — kept very simple by design. The PRD wants reassurance,
// not a configuration surface, so we map source-count to a single
// readiness band + headline percentage.
function expectedConfidence(sources: number): { band: 'high' | 'medium' | 'low'; pct: number } {
  if (sources >= 3) return { band: 'high', pct: 84 };
  if (sources === 2) return { band: 'medium', pct: 62 };
  if (sources === 1) return { band: 'low', pct: 38 };
  return { band: 'low', pct: 15 };
}

export default function ICPFitEngineCreate() {
  const navigate = useNavigate();
  const { defaultCrm, isConnected: crmConnected } = useCRMSourceState();
  const [websiteUrl, setWebsiteUrl] = useState('https://company.com');
  const [docs, setDocs] = useState<UploadedDoc[]>(INITIAL_DOCS);
  const [notes, setNotes] = useState('');
  const [expanded, setExpanded] = useState<null | 'website' | 'documents'>(null);

  const sourcesReady =
    (websiteUrl ? 1 : 0) + (docs.length > 0 ? 1 : 0) + (crmConnected ? 1 : 0);
  const confidence = useMemo(() => expectedConfidence(sourcesReady), [sourcesReady]);

  const allReady = !!websiteUrl && docs.length > 0;

  const onGenerate = () => {
    // Kick off generation. In production this will start the analysis
    // pipeline; for now we navigate back to the engine overview so the
    // newly-created ICP appears in context.
    navigate('/icp-fit-engine');
  };

  return (
    <>
      <SEO title="Create new ICP" description="Generate an ICP from your connected evidence." />
      <FitEngineShell
        title="Create new ICP"
        description="Vee will use your connected CRM, website and documents to generate your ICP."
      >
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-5 items-start">
          {/* Left column — evidence + optional context */}
          <div className="space-y-5">
            <Card className="bg-white border-corp-violet-light/60 shadow-sm">
              <CardContent className="p-5 space-y-1">
                <h3 className="text-base font-bold text-foreground mb-3">Evidence ready</h3>

                <WebsiteRow
                  value={websiteUrl}
                  onChange={setWebsiteUrl}
                  expanded={expanded === 'website'}
                  onToggle={() =>
                    setExpanded((prev) => (prev === 'website' ? null : 'website'))
                  }
                />

                <Divider />

                <DocumentsRow
                  docs={docs}
                  setDocs={setDocs}
                  expanded={expanded === 'documents'}
                  onToggle={() =>
                    setExpanded((prev) => (prev === 'documents' ? null : 'documents'))
                  }
                />

                <Divider />

                <CrmRow defaultCrm={defaultCrm} isConnected={crmConnected} />
              </CardContent>
            </Card>

            <Card className="bg-white border-corp-violet-light/60 shadow-sm">
              <CardContent className="p-5 space-y-3">
                <div>
                  <h3 className="text-base font-bold text-foreground">
                    Anything Vee should know?
                  </h3>
                  <p className="text-xs text-corp-violet-dark3 mt-0.5">
                    Optional context to improve relevance.
                  </p>
                </div>
                <Textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Focus on enterprise SaaS, exclude public sector, prioritise UK and US markets..."
                  className="resize-none"
                />
                <button
                  type="button"
                  className="text-[12px] font-semibold text-corp-accent hover:underline inline-flex items-center gap-1"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add structured context
                </button>
              </CardContent>
            </Card>
          </div>

          {/* Right column — readiness summary + single CTA */}
          <ReadyToGenerate
            sourcesReady={sourcesReady}
            confidence={confidence}
            disabled={!allReady}
            onGenerate={onGenerate}
          />
        </div>

        {/* Bottom info strip — reassures that downstream assets are auto-created */}
        <Card className="bg-corp-violet-white2/80 border-corp-violet-light/60 shadow-none">
          <CardContent className="p-3 flex items-start gap-3 flex-wrap">
            <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-corp-accent/10 text-corp-accent shrink-0 mt-0.5">
              <Info className="w-3.5 h-3.5" />
            </span>
            <p className="flex-1 min-w-0 text-[13px] text-corp-violet-dark3 leading-snug">
              Vee will also create personas, positioning, value proposition, messaging,
              battlecards, launch plan and account scoring.
            </p>
            <button
              type="button"
              className="text-[12px] font-semibold text-corp-accent hover:underline inline-flex items-center gap-1 shrink-0"
            >
              Customise outputs
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </CardContent>
        </Card>
      </FitEngineShell>
    </>
  );
}

function Divider() {
  return <div className="h-px bg-corp-violet-light/60 my-2" />;
}

// ─── Website row ────────────────────────────────────────────────────────────

function WebsiteRow({
  value,
  onChange,
  expanded,
  onToggle,
}: {
  value: string;
  onChange: (next: string) => void;
  expanded: boolean;
  onToggle: () => void;
}) {
  const [draft, setDraft] = useState(value);
  const ready = !!value;
  return (
    <div>
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex items-center gap-3 py-2 text-left rounded-[8px] hover:bg-corp-violet-white2/40 transition-colors px-1"
      >
        <span className="inline-flex items-center justify-center w-10 h-10 rounded-[10px] bg-corp-violet-light/50 text-corp-accent shrink-0">
          <Globe className="w-5 h-5" />
        </span>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold text-foreground leading-tight">Website</p>
          <p className="text-[12px] text-corp-violet-dark3 truncate">{value || 'No website set'}</p>
        </div>
        <StatusPill ready={ready} />
        <span className="text-[12px] font-semibold text-corp-accent hidden sm:inline">Change</span>
        <ChevronDown
          className={cn(
            'h-4 w-4 text-corp-violet-dark3 transition-transform shrink-0',
            expanded && 'rotate-180',
          )}
        />
      </button>

      {expanded && (
        <div className="px-1 pt-2 pb-3 space-y-3">
          <div className="space-y-1.5">
            <label className="text-[11px] uppercase tracking-[0.1em] font-semibold text-corp-violet-dark3">
              Website URL
            </label>
            <Input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="https://company.com"
              className="h-9"
            />
          </div>
          <div className="flex items-center gap-2 justify-end">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setDraft(value);
                onToggle();
              }}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={() => {
                onChange(draft);
                onToggle();
              }}
            >
              <Check className="h-3.5 w-3.5 mr-1.5" />
              Save
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Documents row ──────────────────────────────────────────────────────────

function DocumentsRow({
  docs,
  setDocs,
  expanded,
  onToggle,
}: {
  docs: UploadedDoc[];
  setDocs: (next: UploadedDoc[]) => void;
  expanded: boolean;
  onToggle: () => void;
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const ready = docs.length > 0;
  const summary =
    docs.length === 0
      ? 'No files uploaded'
      : `${docs.length} ${docs.length === 1 ? 'file' : 'files'} uploaded`;

  const handleAddFiles = (files: FileList | null) => {
    if (!files) return;
    const next = Array.from(files).map((f) => ({
      name: f.name,
      size: f.size,
      type: f.name.split('.').pop() ?? 'file',
    }));
    setDocs([...docs, ...next]);
  };

  return (
    <div>
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex items-center gap-3 py-2 text-left rounded-[8px] hover:bg-corp-violet-white2/40 transition-colors px-1"
      >
        <span className="inline-flex items-center justify-center w-10 h-10 rounded-[10px] bg-corp-violet-light/50 text-corp-accent shrink-0">
          <FileText className="w-5 h-5" />
        </span>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold text-foreground leading-tight">Documents</p>
          <p className="text-[12px] text-corp-violet-dark3 truncate">{summary}</p>
        </div>
        <StatusPill ready={ready} />
        <span className="text-[12px] font-semibold text-corp-accent hidden sm:inline">View files</span>
        <ChevronDown
          className={cn(
            'h-4 w-4 text-corp-violet-dark3 transition-transform shrink-0',
            expanded && 'rotate-180',
          )}
        />
      </button>

      {expanded && (
        <div className="px-1 pt-2 pb-3 space-y-3">
          {docs.length > 0 && (
            <ul className="space-y-1.5">
              {docs.map((doc, idx) => (
                <li
                  key={`${doc.name}-${idx}`}
                  className="flex items-center gap-2 text-xs text-foreground bg-corp-violet-white2/50 px-2.5 py-2 rounded-[8px]"
                >
                  <FileText className="h-3.5 w-3.5 text-corp-accent shrink-0" />
                  <span className="truncate flex-1">{doc.name}</span>
                  <span className="text-corp-violet-dark3 shrink-0 tabular-nums">
                    {(doc.size / 1024 / 1024).toFixed(1)}MB
                  </span>
                  <button
                    type="button"
                    onClick={() => setDocs(docs.filter((_, i) => i !== idx))}
                    aria-label={`Remove ${doc.name}`}
                    className="text-corp-violet-dark3 hover:text-[#C91E1C] transition-colors shrink-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div
            className="border-2 border-dashed border-corp-violet-light rounded-[10px] p-3 text-center bg-corp-violet-white2/30 cursor-pointer hover:bg-corp-violet-white2/50 transition-colors"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload className="h-4 w-4 text-corp-accent mx-auto mb-1" />
            <p className="text-xs font-semibold text-foreground">Drag &amp; drop files here</p>
            <p className="text-[11px] text-corp-violet-dark3 mt-0.5">or click to browse</p>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              hidden
              onChange={(e) => handleAddFiles(e.target.files)}
            />
          </div>
        </div>
      )}
    </div>
  );
}

// ─── CRM row (HubSpot / Salesforce / Pipedrive — connected or not) ──────────

function CrmRow({
  defaultCrm,
  isConnected,
}: {
  defaultCrm: 'hubspot' | 'pipedrive' | 'salesforce' | null;
  isConnected: boolean;
}) {
  const brand = defaultCrm ? CRM_LABEL[defaultCrm] : null;
  const label = brand?.label ?? 'CRM';
  const summary = isConnected
    ? '178 deals ready'
    : brand
      ? `Connect ${brand.label} to lift confidence`
      : 'Set a default CRM in workspace settings';
  const manageHref = defaultCrm ? `/integrations/${defaultCrm}` : '/settings/workspace';
  const manageLabel = isConnected ? 'Manage' : brand ? `Connect ${brand.label}` : 'Set CRM';

  return (
    <div className="flex items-center gap-3 py-2 px-1">
      <span className="inline-flex items-center justify-center w-10 h-10 rounded-[10px] bg-corp-violet-light/50 shrink-0 overflow-hidden">
        {brand ? (
          <img
            src={getIntegrationIcon(brand.iconName)}
            alt={brand.label}
            className="w-5 h-5 object-contain"
          />
        ) : (
          <LinkIcon className="w-5 h-5 text-corp-accent" />
        )}
      </span>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-bold text-foreground leading-tight">{label}</p>
        <p className="text-[12px] text-corp-violet-dark3 truncate">{summary}</p>
      </div>
      <StatusPill ready={isConnected} label={isConnected ? 'Connected' : 'Not connected'} />
      <Link
        to={manageHref}
        className="text-[12px] font-semibold text-corp-accent hover:underline shrink-0"
      >
        {manageLabel}
      </Link>
    </div>
  );
}

// ─── Status pill ────────────────────────────────────────────────────────────

function StatusPill({ ready, label }: { ready: boolean; label?: string }) {
  const text = label ?? (ready ? 'Ready' : 'Not ready');
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold shrink-0',
        ready ? 'bg-[#53C59D]/15 text-[#1F8F69]' : 'bg-[#C91E1C]/10 text-[#C91E1C]',
      )}
    >
      <span
        className={cn(
          'inline-block w-1.5 h-1.5 rounded-full',
          ready ? 'bg-[#53C59D]' : 'bg-[#C91E1C]',
        )}
      />
      {text}
    </span>
  );
}

// ─── Right column: Ready to generate ────────────────────────────────────────

function ReadyToGenerate({
  sourcesReady,
  confidence,
  disabled,
  onGenerate,
}: {
  sourcesReady: number;
  confidence: { band: 'high' | 'medium' | 'low'; pct: number };
  disabled: boolean;
  onGenerate: () => void;
}) {
  const confidenceLabel =
    confidence.band === 'high'
      ? `High (${confidence.pct}%)`
      : confidence.band === 'medium'
        ? `Medium (${confidence.pct}%)`
        : `Low (${confidence.pct}%)`;
  const confidenceTone =
    confidence.band === 'high'
      ? 'bg-[#53C59D]/15 text-[#1F8F69]'
      : confidence.band === 'medium'
        ? 'bg-[#F09C4B]/15 text-[#B26A1C]'
        : 'bg-[#C91E1C]/10 text-[#C91E1C]';

  return (
    <Card className="bg-white border-corp-violet-light/60 shadow-sm sticky top-4">
      <CardContent className="p-5 space-y-4">
        <h3 className="text-base font-bold text-foreground">Ready to generate</h3>

        <SummaryRow
          icon={<LinkIcon className="w-4 h-4 text-corp-accent" />}
          label="Sources connected"
          value={<span className="text-base font-extrabold tabular-nums">{sourcesReady} of 3</span>}
        />
        <SummaryRow
          icon={<BarChart3 className="w-4 h-4 text-corp-accent" />}
          label="Expected confidence"
          value={
            <span
              className={cn(
                'inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold',
                confidenceTone,
              )}
            >
              {confidenceLabel}
            </span>
          }
        />
        <SummaryRow
          icon={<Clock className="w-4 h-4 text-corp-accent" />}
          label="Estimated time"
          value={<span className="text-sm font-bold tabular-nums">~2–3 minutes</span>}
        />

        <p className="text-[12px] text-corp-violet-dark3 leading-snug pt-1">
          Your ICP will power downstream GTM assets automatically.
        </p>

        <Button
          size="lg"
          className="w-full justify-between"
          onClick={onGenerate}
          disabled={disabled}
        >
          Generate ICP
          <ArrowRight className="h-4 w-4" />
        </Button>
      </CardContent>
    </Card>
  );
}

function SummaryRow({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-3">
      <span className="inline-flex items-center justify-center w-9 h-9 rounded-[10px] bg-corp-violet-light/50 shrink-0">
        {icon}
      </span>
      <div className="flex-1 min-w-0">
        <p className="text-[11px] uppercase tracking-[0.1em] font-semibold text-corp-violet-dark3">
          {label}
        </p>
        <div className="mt-0.5">{value}</div>
      </div>
    </div>
  );
}
